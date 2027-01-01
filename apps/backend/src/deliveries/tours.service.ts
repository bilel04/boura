import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Between, DataSource, EntityManager, In, Not } from 'typeorm';
import { Shop } from '../common/shop';
import { shopDay } from '../common/shop-day';
import { DeliveryType, Order, OrderStatus } from '../orders/entities/order.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { DeliverySlot } from '../slots/entities/delivery-slot.entity';
import { addDays, weekdayOf } from '../slots/slot-rules';
import { Role, User } from '../users/entities/user.entity';
import { canAnswer, dueCents, heldCents, recipientOf, wasRemoved } from './delivery-rules';
import type { CourierLoadDto, SaveTourDto, TourDayDto, ToursDto } from './dto/tours.dto';
import { Delivery, DeliveryStatus } from './entities/delivery.entity';
import { recall, recallStranded } from './order-deliveries';

/** Une commande qu'on peut mettre dans une tournée, prête ou non. */
const ASSIGNABLE = [OrderStatus.CONFIRMED, OrderStatus.PREPARING, OrderStatus.READY];
const CHANGED = 'La tournée a changé ailleurs. La liste a été actualisée.';

/** Deux semaines : la bande affichée, et de quoi trouver la livraison suivante. */
const DAYS_AHEAD = 14;

const canDeliverOn = (user: User, date: string) =>
  user.role === Role.COURIER && user.isActive
  && (!user.accessEndsOn || (user.accessEndsOn >= date && user.accessEndsOn >= shopDay()));

/** L'affectation des livraisons, réservée à l'admin. */
@Injectable()
export class ToursService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly notifications: NotificationsService,
  ) {}

  async days(from: string, shop: Shop): Promise<TourDayDto[]> {
    const dates = Array.from({ length: DAYS_AHEAD }, (_, index) => addDays(from, index));
    const manager = this.dataSource.manager;
    const found = await manager.find(Order, {
      where: {
        shop, deliveryType: DeliveryType.LIVRAISON, status: In([...ASSIGNABLE, OrderStatus.DELIVERED]),
        deliveryDate: Between(from as unknown as Date, dates[DAYS_AHEAD - 1] as unknown as Date),
      },
      select: { id: true, status: true, deliveryDate: true, slotStart: true, slotEnd: true },
      loadEagerRelations: false,
      order: { slotStart: 'ASC' },
    });
    const orders = this.visible(found, await this.stopsOf(manager, found));
    return dates.map((date) => {
      const mine = orders.filter((order) => String(order.deliveryDate).slice(0, 10) === date);
      const first = mine.find((order) => order.slotStart);
      return { date, deliveries: mine.length, start: first?.slotStart ?? null, end: first?.slotEnd ?? null };
    });
  }

  async day(date: string, shop: Shop): Promise<ToursDto> {
    const manager = this.dataSource.manager;
    const orders = await manager.find(Order, {
      where: {
        shop, deliveryDate: date as unknown as Date, deliveryType: DeliveryType.LIVRAISON,
        status: In([...ASSIGNABLE, OrderStatus.DELIVERED]),
      },
      relations: { items: true },
      order: { orderNumber: 'ASC' },
    });
    const latest = await this.stopsOf(manager, orders);
    const shown = this.visible(orders, latest);
    const planned = await manager.find(DeliverySlot, {
      where: { shop, weekday: weekdayOf(date), isActive: true, allowsDelivery: true },
    });
    const slots = new Map<string | null, { start: string | null; end: string | null }>();
    for (const slot of planned) slots.set(slot.startTime.slice(0, 5), { start: slot.startTime.slice(0, 5), end: slot.endTime.slice(0, 5) });
    for (const order of shown) {
      const start = order.slotStart ?? null;
      if (!slots.has(start)) slots.set(start, { start, end: order.slotEnd ?? null });
    }
    const assigned = new Set([...latest.values()].map((delivery) => delivery.courierId));
    // Un compte qui a changé de rôle reste listé tant qu'il porte des arrêts
    const couriers = await manager.find(User, {
      where: [{ role: Role.COURIER }, { id: In([...assigned]) }], order: { name: 'ASC' },
    });
    return {
      date,
      shop,
      slots: [...slots.values()].sort((a, b) => (a.start ?? '99').localeCompare(b.start ?? '99')),
      orders: shown.map((order) => {
        const delivery = latest.get(order.id);
        return {
          id: order.id,
          orderNumber: order.orderNumber,
          slotStart: order.slotStart ?? null,
          name: recipientOf(order).name,
          zone: order.deliveryZone ?? null,
          bouquets: order.items.reduce((sum, item) => sum + item.quantity, 0),
          amountDue: dueCents(order) / 100,
          isGift: order.isGift,
          status: order.status,
          delivery: delivery
            ? {
                id: delivery.id,
                courierId: delivery.courierId,
                courierName: delivery.courier!.name,
                status: delivery.status,
                // Son livreur ne peut plus répondre : la commande peut passer à un autre
                stranded: (delivery.status === DeliveryStatus.ASSIGNED || delivery.status === DeliveryStatus.OUT)
                  && !canAnswer(delivery.courier!),
                position: delivery.position,
                failureReason: delivery.failureReason ?? null,
                failureNote: delivery.failureNote ?? null,
                closedAt: delivery.closedAt ?? null,
              }
            : null,
        };
      }),
      // Un livreur coupé reste listé tant qu'il a des arrêts ce jour-là, pour les reprendre
      couriers: couriers
        .filter((user) => canDeliverOn(user, date) || assigned.has(user.id))
        .map((user) => ({
          id: user.id,
          name: user.name,
          accessEndsOn: user.accessEndsOn ?? null,
          available: canDeliverOn(user, date) && date >= shopDay(),
        })),
    };
  }

  /**
   * La tournée d'un livreur sur un créneau, telle que l'admin la veut : les arrêts
   * pas encore partis, ajoutés, retirés et ordonnés d'un seul geste.
   */
  async save(dto: SaveTourDto): Promise<ToursDto> {
    await this.dataSource.transaction(async (manager) => {
      // Le verrou du livreur met ses affectations les unes après les autres
      const courier = await manager.findOne(User, { where: { id: dto.courierId }, lock: { mode: 'pessimistic_write' } });
      if (!courier) throw new NotFoundException('Livreur introuvable');
      const mine = (await manager.find(Delivery, {
        where: { courierId: courier.id, date: dto.date },
        relations: { order: true },
      })).filter((delivery) => (delivery.slotStart ?? null) === dto.slotStart);
      const movable = mine.filter((delivery) =>
        delivery.status === DeliveryStatus.ASSIGNED && delivery.order!.status !== OrderStatus.CANCELLED
        && delivery.order!.shop === dto.shop);
      const current = new Set(movable.map((delivery) => delivery.orderId));
      const wanted = [...new Set(dto.orderIds)];
      if (current.size !== dto.previous.length || dto.previous.some((id) => !current.has(id))) {
        throw new ConflictException(CHANGED);
      }
      const added = wanted.filter((id) => !current.has(id));
      if (added.length) {
        if (dto.date < shopDay()) throw new ConflictException('Ce jour est passé');
        if (!canDeliverOn(courier, dto.date)) {
          throw new ConflictException('Ce compte n’est pas un livreur actif ce jour-là');
        }
        const elsewhere = mine.some((delivery) =>
          delivery.order!.shop !== dto.shop && delivery.order!.status !== OrderStatus.CANCELLED
          && (delivery.status === DeliveryStatus.ASSIGNED || delivery.status === DeliveryStatus.OUT));
        if (elsewhere) {
          throw new ConflictException('Une tournée part d’une seule boutique : ce livreur en a déjà une ailleurs sur ce créneau');
        }
      }
      await this.lockOrders(manager, [...new Set([...added, ...current])]);
      await recallStranded(manager, added);
      const slots = await this.assignable(manager, added, dto);
      // Un arrêt parti entre la lecture et les verrous ne bouge plus
      if (current.size) {
        const still = await manager.count(Delivery, {
          where: { id: In(movable.map((delivery) => delivery.id)), status: DeliveryStatus.ASSIGNED },
        });
        if (still !== current.size) throw new ConflictException(CHANGED);
      }
      const removed = movable.filter((delivery) => !wanted.includes(delivery.orderId));
      await recall(manager, removed.map((delivery) => delivery.id));
      // La suite se place après les arrêts partis ou terminés
      const start = Math.max(0, ...mine.filter((delivery) => !current.has(delivery.orderId)).map((delivery) => delivery.position));
      const stops: Partial<Delivery>[] = [];
      for (const [index, orderId] of wanted.entries()) {
        const position = start + index + 1;
        const existing = movable.find((delivery) => delivery.orderId === orderId);
        if (existing) {
          if (existing.position !== position) await manager.update(Delivery, existing.id, { position });
          continue;
        }
        const order = slots.get(orderId)!;
        stops.push({
          orderId, courierId: courier.id, date: dto.date, position,
          slotStart: order.slotStart ?? null, slotEnd: order.slotEnd ?? null,
        });
      }
      if (stops.length) await manager.insert(Delivery, stops);
    });
    this.notifications.workshopChanged();
    return this.day(dto.date, dto.shop);
  }

  async load(courierId: string): Promise<CourierLoadDto> {
    const manager = this.dataSource.manager;
    const pending = await manager
      .createQueryBuilder(Delivery, 'delivery')
      .innerJoin('delivery.order', 'order')
      .where('delivery.courier_id = :courierId', { courierId })
      .andWhere('(delivery.status = :out OR (delivery.status = :assigned AND delivery.date >= :today))', {
        out: DeliveryStatus.OUT, assigned: DeliveryStatus.ASSIGNED, today: shopDay(),
      })
      .andWhere('order.status <> :cancelled', { cancelled: OrderStatus.CANCELLED })
      .getCount();
    return { pendingDeliveries: pending, cashHeld: (await heldCents(manager, courierId)) / 100 };
  }

  /** Le dernier arrêt de chaque commande : c'est celui qui compte. */
  private async stopsOf(manager: EntityManager, orders: Order[]): Promise<Map<string, Delivery>> {
    if (!orders.length) return new Map();
    const deliveries = await manager.find(Delivery, {
      where: { orderId: In(orders.map((order) => order.id)) },
      relations: { courier: true },
      order: { createdAt: 'ASC' },
    });
    return new Map(
      deliveries.filter((delivery) => !wasRemoved(delivery)).map((delivery) => [delivery.orderId, delivery]),
    );
  }

  /** Livrée sans tournée (au comptoir, par la fiche) : rien à montrer ici, ni à compter. */
  private visible(orders: Order[], latest: Map<string, Delivery>): Order[] {
    return orders.filter((order) => order.status !== OrderStatus.DELIVERED || latest.has(order.id));
  }

  private async lockOrders(manager: EntityManager, ids: string[]): Promise<void> {
    if (!ids.length) return;
    // Toujours dans le même ordre : deux affectations croisées ne s'attendent pas l'une l'autre
    await manager.find(Order, {
      where: { id: In(ids) }, select: { id: true }, loadEagerRelations: false,
      order: { id: 'ASC' }, lock: { mode: 'pessimistic_write' },
    });
  }

  /** Les commandes à ajouter, si toutes peuvent encore entrer dans cette tournée. */
  private async assignable(manager: EntityManager, ids: string[], dto: SaveTourDto): Promise<Map<string, Order>> {
    if (!ids.length) return new Map();
    const orders = new Map(
      (await manager.find(Order, { where: { id: In(ids) }, loadEagerRelations: false }))
        .map((order) => [order.id, order]),
    );
    const taken = new Set(
      (await manager.find(Delivery, {
        where: { orderId: In(ids), status: Not(DeliveryStatus.FAILED) },
        select: { id: true, orderId: true },
        loadEagerRelations: false,
      })).map((delivery) => delivery.orderId),
    );
    for (const id of ids) {
      const order = orders.get(id);
      if (!order || taken.has(id) || !ASSIGNABLE.includes(order.status) || order.shop !== dto.shop
        || order.deliveryType !== DeliveryType.LIVRAISON || String(order.deliveryDate).slice(0, 10) !== dto.date
        || (order.slotStart ?? null) !== dto.slotStart) {
        const reference = order ? `La n° ${order.orderNumber.split('-').at(-1)}` : 'Une commande';
        throw new ConflictException(`${reference} vient d’être affectée, déplacée ou annulée ailleurs. La liste a été actualisée.`);
      }
    }
    return orders;
  }
}
