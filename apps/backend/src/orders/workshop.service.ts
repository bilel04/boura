import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Between, DataSource, In, IsNull, LessThan, LessThanOrEqual, Raw } from 'typeorm';
import { Bouquet } from '../bouquets/entities/bouquet.entity';
import { Shop } from '../common/shop';
import { shopDay, utcStartOfShopDaySql } from '../common/shop-day';
import { Product } from '../products/entities/product.entity';
import { addDays } from '../slots/slot-rules';
import { Role } from '../users/entities/user.entity';
import { WORKSHOP_STEPS, WorkshopDayCountDto, WorkshopDayDto, WorkshopNeedDto, WorkshopOrderDto } from './dto/workshop.dto';
import { OrderItem, ProductType } from './entities/order-item.entity';
import { DeliveryType, Order, OrderStatus } from './entities/order.entity';
import { OrderLifecycleService } from './order-lifecycle.service';

export interface WorkshopActor {
  id: string;
  role: Role;
  shop: Shop;
}

type Stem = { productId: string; quantity: number };

/** Deux semaines : la bande affichée, et de quoi trouver la commande suivante. */
const DAYS_AHEAD = 14;

/** La lecture et les gestes de l'atelier. Une fleuriste ne sort jamais de sa boutique. */
@Injectable()
export class WorkshopService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly lifecycle: OrderLifecycleService,
  ) {}

  async day(actor: WorkshopActor, date = shopDay(), requested?: Shop): Promise<WorkshopDayDto> {
    const shop = actor.role === Role.ADMIN ? (requested ?? actor.shop) : actor.shop;
    const today = shopDay();
    const orders = this.dataSource.getRepository(Order);
    const day = date as unknown as Date;
    const found = await orders.find({
      where: [
        { shop, deliveryDate: day, status: In([...WORKSHOP_STEPS, OrderStatus.CANCELLED]) },
        // Aujourd'hui montre aussi les jours passés : ce qui n'est pas parti, et ce
        // qui vient d'être annulé
        ...(date === today
          ? [
              { shop, deliveryDate: LessThan(day), status: In(WORKSHOP_STEPS) },
              {
                shop, deliveryDate: LessThan(day), status: OrderStatus.CANCELLED,
                closedAt: Raw((column) => `${column} >= ${utcStartOfShopDaySql(':today')}`, { today }),
              },
            ]
          : []),
      ],
      select: {
        id: true, orderNumber: true, status: true, statusHistory: true, deliveryDate: true,
        deliveryTime: true, slotStart: true, slotEnd: true, deliveryType: true, deliveryZone: true, isGift: true,
        recipientName: true, cardMessage: true, cardAnonymous: true, customerName: true,
        workshopNote: true, stockTakenAt: true,
      },
      relations: { items: true },
    });
    // Une annulation ne reste à l'écran que si l'atelier avait pu voir la commande
    const shown = found.filter((order) =>
      order.status !== OrderStatus.CANCELLED ||
      !!order.statusHistory?.some((event) => WORKSHOP_STEPS.includes(event.status)));
    const recipes = await this.recipes(shown.flatMap((order) => order.items));
    return {
      date,
      shop,
      orders: shown
        .map((order) => this.card(order, recipes))
        .sort((a, b) => `${a.date} ${a.slotStart ?? '99'}`.localeCompare(`${b.date} ${b.slotStart ?? '99'}`)),
      stems: await this.stems(shop, date, shown, recipes),
    };
  }

  async days(actor: WorkshopActor, from: string, requested?: Shop): Promise<WorkshopDayCountDto[]> {
    const shop = actor.role === Role.ADMIN ? (requested ?? actor.shop) : actor.shop;
    const today = shopDay();
    const dates = Array.from({ length: DAYS_AHEAD }, (_, index) => addDays(from, index));
    const range = Between(from as unknown as Date, dates[DAYS_AHEAD - 1] as unknown as Date);
    const found = await this.dataSource.getRepository(Order).find({
      where: [
        { shop, deliveryDate: range, status: In(WORKSHOP_STEPS) },
        // Les retards s'affichent aujourd'hui : ils comptent aussi
        ...(dates.includes(today)
          ? [{ shop, deliveryDate: LessThan(today as unknown as Date), status: In(WORKSHOP_STEPS) }]
          : []),
      ],
      select: { id: true, deliveryDate: true, slotStart: true, deliveryTime: true },
      loadEagerRelations: false,
    });
    return dates.map((date) => {
      const mine = found.filter((order) => {
        const due = String(order.deliveryDate).slice(0, 10);
        return date === today ? due <= today : due === date;
      });
      const hours = mine
        .filter((order) => String(order.deliveryDate).slice(0, 10) === date)
        .flatMap((order) => order.slotStart ?? order.deliveryTime ?? [])
        .sort();
      return { date, orders: mine.length, start: hours[0]?.slice(0, 5) ?? null };
    });
  }

  /** Avance ou recule d'un pas ; les règles de stock sont celles de la fiche commande. */
  async move(actor: WorkshopActor, id: string, from: OrderStatus, status: OrderStatus): Promise<WorkshopOrderDto> {
    await this.lifecycle.updateStatus(id, { status }, actor.id, (current) => {
      if (actor.role !== Role.ADMIN && current.shop !== actor.shop) {
        throw new NotFoundException(`Commande ${id} introuvable`);
      }
      if (current.status !== from) {
        throw new ConflictException('La commande a changé : elle a été mise à jour depuis un autre écran');
      }
    });
    const order = await this.dataSource.getRepository(Order).findOneOrFail({
      where: { id }, relations: { items: true },
    });
    return this.card(order, await this.recipes(order.items));
  }

  private async recipes(items: OrderItem[]): Promise<Map<string, { name: string; stem: Stem }[]>> {
    const ids = [...new Set(items.flatMap((item) => (item.bouquetId ? [item.bouquetId] : [])))];
    const bouquets = ids.length
      ? await this.dataSource.getRepository(Bouquet).find({
          where: { id: In(ids) }, relations: { compositions: { product: true } },
        })
      : [];
    return new Map(bouquets.map((bouquet) => [
      bouquet.id,
      bouquet.compositions.map((part) => ({
        name: part.product.name, stem: { productId: part.productId, quantity: part.quantity },
      })),
    ]));
  }

  private composition(item: OrderItem, recipes: Map<string, { name: string; stem: Stem }[]>) {
    if (item.productType === ProductType.CUSTOM) {
      return (item.customComposition ?? []).map((part) => ({
        name: part.productName, stem: { productId: part.productId, quantity: part.quantity },
      }));
    }
    return recipes.get(item.bouquetId ?? '') ?? [];
  }

  private card(order: Order, recipes: Map<string, { name: string; stem: Stem }[]>): WorkshopOrderDto {
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      date: String(order.deliveryDate).slice(0, 10),
      slotStart: order.slotStart ?? order.deliveryTime ?? null,
      slotEnd: order.slotEnd ?? null,
      deliveryType: order.deliveryType,
      deliveryZone: order.deliveryType === DeliveryType.LIVRAISON ? (order.deliveryZone ?? null) : null,
      recipientName: order.isGift ? (order.recipientName ?? null) : null,
      cardMessage: order.cardMessage ?? null,
      signature: order.cardMessage && !order.cardAnonymous ? order.customerName : null,
      workshopNote: order.workshopNote ?? null,
      lines: order.items.map((item) => ({
        name: item.bouquetName,
        quantity: item.quantity,
        composition: this.composition(item, recipes).map((part) => ({ name: part.name, quantity: part.stem.quantity })),
      })),
    };
  }

  /** Ce qu'il reste à sortir ce jour-là, face au stock que l'autre atelier puise aussi. */
  private async stems(
    shop: Shop,
    date: string,
    shown: Order[],
    recipes: Map<string, { name: string; stem: Stem }[]>,
  ): Promise<WorkshopNeedDto[]> {
    const waiting = (order: Order) => order.status === OrderStatus.CONFIRMED && !order.stockTakenAt;
    const mine = this.totals(shown.filter(waiting).flatMap((order) => order.items), recipes);
    if (!mine.size) return [];
    const elsewhere = await this.dataSource.getRepository(Order).find({
      where: {
        shop: shop === Shop.MIDOUN ? Shop.HOUMT_SOUK : Shop.MIDOUN,
        // Comme pour cet atelier, les retards de l'autre puisent encore dans le stock
        deliveryDate: date === shopDay() ? LessThanOrEqual(date as unknown as Date) : (date as unknown as Date),
        status: OrderStatus.CONFIRMED, stockTakenAt: IsNull(),
      },
      relations: { items: true },
    });
    const otherItems = elsewhere.flatMap((order) => order.items);
    const other = this.totals(otherItems, await this.recipes(otherItems));
    const products = await this.dataSource.getRepository(Product).find({ where: { id: In([...mine.keys()]) } });
    return products
      .map((product) => {
        const needed = mine.get(product.id)!;
        const missing = Math.max(0, needed + (other.get(product.id) ?? 0) - product.stockQuantity);
        return { productId: product.id, name: product.name, needed, inStock: product.stockQuantity, missing: Math.min(missing, needed) };
      })
      .sort((a, b) => b.missing - a.missing || a.name.localeCompare(b.name, 'fr'));
  }

  private totals(items: OrderItem[], recipes: Map<string, { name: string; stem: Stem }[]>) {
    const totals = new Map<string, number>();
    for (const item of items) {
      for (const { stem } of this.composition(item, recipes)) {
        totals.set(stem.productId, (totals.get(stem.productId) ?? 0) + stem.quantity * item.quantity);
      }
    }
    return totals;
  }
}
