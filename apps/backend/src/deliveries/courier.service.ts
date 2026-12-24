import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { shopDay } from '../common/shop-day';
import { NotificationType } from '../notifications/entities/notification.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { Order, OrderStatus } from '../orders/entities/order.entity';
import { announce } from '../orders/order-notice';
import { createStatusEvent } from '../orders/status-history';
import { PaymentsService } from '../payments/payments.service';
import { User } from '../users/entities/user.entity';
import { dueCents, heldCents, recipientOf, wasRemoved } from './delivery-rules';
import type { CourierActionDto, CourierStopDto, CourierTourDto, DeliverDto, FailDeliveryDto } from './dto/courier.dto';
import { Delivery, DeliveryStatus } from './entities/delivery.entity';

const CANCELLED = 'La commande a été annulée : ne la remettez pas, rapportez le bouquet à la boutique.';
const GIFT_UNPAID = 'Cadeau pas encore réglé : le destinataire ne paie pas. Appelez la boutique.';

interface Stop {
  delivery: Delivery;
  order: Order;
}

/** Ce qu'une action change ; ou pourquoi elle est refusée. */
type Outcome = void | { refused: string };

/** La tournée d'un livreur. Il ne voit et ne touche que ses arrêts : le reste n'existe pas. */
@Injectable()
export class CourierService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly notifications: NotificationsService,
    private readonly payments: PaymentsService,
  ) {}

  /** Les arrêts du jour, et ceux partis qui n'ont pas encore de réponse. */
  async tour(courierId: string): Promise<CourierTourDto> {
    const date = shopDay();
    const manager = this.dataSource.manager;
    const deliveries = await manager.find(Delivery, {
      where: [{ courierId, date }, { courierId, status: DeliveryStatus.OUT }],
      relations: { order: { items: true } },
    });
    return {
      date,
      cashHeld: (await heldCents(manager, courierId)) / 100,
      stops: deliveries
        .map((delivery) => ({ delivery, order: delivery.order! }))
        // Ni les arrêts retirés avant départ, ni une commande annulée après un échec
        .filter(({ delivery, order }) =>
          !wasRemoved(delivery) && (order.status !== OrderStatus.CANCELLED || delivery.status !== DeliveryStatus.FAILED))
        .sort((a, b) =>
          `${a.delivery.date} ${a.delivery.slotStart ?? '99'}`.localeCompare(`${b.delivery.date} ${b.delivery.slotStart ?? '99'}`)
          || a.delivery.position - b.delivery.position)
        .map((stop) => this.view(stop)),
    };
  }

  /** « Je pars » : le bouquet doit être prêt, et l'arrêt ne bouge plus. */
  async depart(courierId: string, id: string, dto: CourierActionDto): Promise<CourierStopDto> {
    return this.act(courierId, id, async (manager, { delivery, order }) => {
      if (delivery.departActionId === dto.actionId || delivery.status === DeliveryStatus.OUT) return;
      if (order.status === OrderStatus.CANCELLED) return { refused: CANCELLED };
      if (delivery.status !== DeliveryStatus.ASSIGNED) return { refused: 'Cet arrêt est déjà terminé.' };
      if (order.status !== OrderStatus.READY) return { refused: 'Le bouquet n’est pas encore prêt.' };
      if (order.isGift && dueCents(order) > 0) return { refused: GIFT_UNPAID };
      await manager.update(Delivery, delivery.id, {
        status: DeliveryStatus.OUT,
        departedAt: momentOf(dto.at),
        departActionId: dto.actionId,
      });
      // Un nouveau passage après un échec s'annonce de nouveau
      await announce(manager, order.id, 'OUT', { once: delivery.id });
    });
  }

  /** « Remis à… » : la commande est livrée et les espèces inscrites au nom du livreur. */
  async deliver(courierId: string, id: string, dto: DeliverDto): Promise<CourierStopDto> {
    const collected = Math.round(dto.collected * 100);
    return this.act(courierId, id, async (manager, { delivery, order }, notify) => {
      if (delivery.closeActionId === dto.actionId && delivery.status === DeliveryStatus.DELIVERED) return;
      const due = dueCents(order);
      const refused = order.status === OrderStatus.CANCELLED
        ? 'La commande a été annulée : la remise n’est pas enregistrée et aucune somme n’est inscrite.'
        : delivery.status !== DeliveryStatus.OUT || order.status !== OrderStatus.READY
          ? 'Cet arrêt n’est plus en cours : la remise n’est pas enregistrée.'
          : collected !== due
            ? `Le montant à encaisser a changé : ${(due / 100).toFixed(2)} TND. Rien n’est enregistré.`
            : null;
      if (refused) {
        await notify(NotificationType.DELIVERY_REFUSED, {
          detail: `${refused}${collected ? ` Le livreur dit avoir reçu ${(collected / 100).toFixed(2)} TND.` : ''}`,
          amount: collected / 100,
        });
        return { refused: `${refused} La boutique est prévenue.` };
      }
      const closedAt = momentOf(dto.at, delivery.departedAt);
      await manager.update(Delivery, delivery.id, {
        status: DeliveryStatus.DELIVERED,
        deliveredTo: dto.deliveredTo,
        collected: collected / 100,
        closedAt,
        closeActionId: dto.actionId,
      });
      await manager.update(Order, order.id, {
        status: OrderStatus.DELIVERED,
        closedAt: new Date(),
        statusHistory: [
          ...(order.statusHistory ?? []),
          createStatusEvent(OrderStatus.DELIVERED, 'Remise par le livreur', courierId),
        ],
      });
      if (collected > 0) await this.payments.collectByCourier(manager, order, collected, courierId);
      await announce(manager, order.id, 'DELIVERED');
    });
  }

  /** « Absent » : la commande reste prête, l'équipe est prévenue et replanifie. */
  async fail(courierId: string, id: string, dto: FailDeliveryDto): Promise<CourierStopDto> {
    return this.act(courierId, id, async (manager, { delivery, order }, notify) => {
      if (delivery.closeActionId === dto.actionId && delivery.status === DeliveryStatus.FAILED) return;
      if (order.status === OrderStatus.CANCELLED) return { refused: CANCELLED };
      if (delivery.status !== DeliveryStatus.OUT) return { refused: 'Cet arrêt n’est pas en cours.' };
      await manager.update(Delivery, delivery.id, {
        status: DeliveryStatus.FAILED,
        failureReason: dto.reason,
        failureNote: dto.note || null,
        closedAt: momentOf(dto.at, delivery.departedAt),
        closeActionId: dto.actionId,
      });
      await notify(NotificationType.DELIVERY_FAILED, {
        detail: [REASONS[dto.reason], dto.note].filter(Boolean).join(' : '),
        amount: order.finalAmount,
      });
    });
  }

  /**
   * Toute action se joue sous les mêmes verrous, dans le même ordre que
   * l'affectation et la remise de caisse : le livreur, la commande, puis l'arrêt.
   * Un refus est enregistré avec son alerte, puis annoncé au téléphone.
   */
  private async act(
    courierId: string,
    id: string,
    work: (
      manager: EntityManager,
      stop: Stop,
      notify: (type: NotificationType, alert: { detail: string; amount: number }) => Promise<void>,
    ) => Promise<Outcome>,
  ): Promise<CourierStopDto> {
    const outcome = await this.notifications.transaction(async (manager, notify) => {
      const courier = await manager.findOne(User, {
        where: { id: courierId }, select: { id: true, name: true }, lock: { mode: 'pessimistic_read' },
      });
      const found = await manager.findOne(Delivery, { where: { id, courierId }, select: { id: true, orderId: true } });
      if (!courier || !found) throw new NotFoundException('Livraison introuvable');
      // loadEagerRelations: false évite le LEFT JOIN qui rend FOR UPDATE invalide sur PG
      await manager.findOne(Order, {
        where: { id: found.orderId }, select: { id: true }, loadEagerRelations: false,
        lock: { mode: 'pessimistic_write' },
      });
      // Relu après le verrou : la boutique a pu retirer ou déplacer l'arrêt
      const delivery = await manager.findOne(Delivery, { where: { id, courierId }, lock: { mode: 'pessimistic_write' } });
      if (!delivery) throw new NotFoundException('Livraison introuvable');
      const order = await manager
        .createQueryBuilder(Order, 'order')
        .addSelect('order.statusHistory')
        .where('order.id = :id', { id: delivery.orderId })
        .getOneOrFail();
      return work(manager, { delivery, order }, (type, { detail, amount }) =>
        notify(type, {
          orderId: order.id,
          orderNumber: order.orderNumber,
          customerName: order.customerName,
          totalAmount: amount,
          courierName: courier.name,
          detail,
        }));
    });
    if (outcome) throw new ConflictException(outcome.refused);
    this.notifications.workshopChanged();
    const delivery = await this.dataSource.manager.findOneOrFail(Delivery, {
      where: { id }, relations: { order: { items: true } },
    });
    return this.view({ delivery, order: delivery.order! });
  }

  private view({ delivery, order }: Stop): CourierStopDto {
    const cancelled = order.status === OrderStatus.CANCELLED;
    const open = !cancelled
      && (delivery.status === DeliveryStatus.ASSIGNED || delivery.status === DeliveryStatus.OUT);
    const { name, phone } = recipientOf(order);
    const gift = order.isGift && dueCents(order) > 0;
    return {
      id: delivery.id,
      orderNumber: order.orderNumber,
      status: delivery.status,
      date: delivery.date,
      slotStart: delivery.slotStart ?? null,
      slotEnd: delivery.slotEnd ?? null,
      shop: order.shop,
      cancelled,
      ready: order.status === OrderStatus.READY,
      blocked: open && gift ? GIFT_UNPAID : null,
      name,
      bouquets: order.items.reduce((sum, item) => sum + item.quantity, 0),
      amountDue: open && !gift ? dueCents(order) / 100 : 0,
      address: open ? (order.deliveryAddress ?? null) : null,
      zone: open ? (order.deliveryZone ?? null) : null,
      landmark: open ? (order.deliveryNotes ?? null) : null,
      phone: open ? phone : null,
      deliveredTo: delivery.deliveredTo ?? null,
      collected: delivery.collected,
      failureReason: delivery.failureReason ?? null,
      closedAt: delivery.closedAt ?? null,
    };
  }
}

const REASONS: Record<string, string> = {
  NOBODY: 'Personne sur place',
  ADDRESS_NOT_FOUND: 'Adresse introuvable',
  REFUSED: 'Refuse le bouquet',
  NO_CASH: 'N’a pas la somme',
  OTHER: 'Autre raison',
};

/** L'heure annoncée par le téléphone, ramenée entre le départ et maintenant. */
function momentOf(at: string | undefined, after?: Date | null): Date {
  const now = Date.now();
  const earliest = after?.getTime() ?? now - 24 * 3_600_000;
  const given = at ? Date.parse(at) : now;
  return new Date(Math.min(now, Math.max(earliest, given)));
}
