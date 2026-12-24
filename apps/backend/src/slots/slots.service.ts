import { orderConflict, OrderConflictCode, orderRefusal } from '../common/order-conflict';
import { openShops, Shop, SHOPS } from '../common/shop';
import { DeliveryZone } from '../delivery-zones/entities/delivery-zone.entity';
import { paymentDueAt } from '../payments/payment-due';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Between, DataSource, EntityManager, In, QueryFailedError } from 'typeorm';
import { Bouquet } from '../bouquets/entities/bouquet.entity';
import { shopDay } from '../common/shop-day';
import { DeliveryType } from '../orders/entities/order.entity';
import { SettingsService } from '../settings/settings.service';
import type { AvailabilityQueryDto, CreateSlotDto, SetSlotDayDto, SlotRangeDto, UpdateSlotDto } from './dto/slot.dto';
import type { AvailableSlotDto, CalendarDayDto, ClosedDayDto, ClosedDayOrderDto, SlotDto, WeekSlotDto } from './dto/slot.response.dto';
import { ClosedDate } from './entities/closed-date.entity';
import { DeliverySlot } from './entities/delivery-slot.entity';
import { SlotDay } from './entities/slot-day.entity';
import { addDays, type BookingRules, type Refusal, REMAINING_SHOWN_UP_TO, toHourMinute, webRefusal, weekdayOf } from './slot-rules';

const MAX_RANGE_DAYS = 400;

export interface SlotRequest {
  slotId: string;
  date: string;
  type: DeliveryType;
  /** Bouquets de la commande ; une réservation sans article compte pour une place. */
  quantity: number;
  excludeOrderId?: string;
  /** La boutique attendue : un créneau d'une autre est refusé. */
  shop?: Shop;
}

/** Le site respecte les règles et la capacité ; l'admin peut dépasser après confirmation. */
export type SlotChannel =
  | { web: true; rules: BookingRules; sameDayAllowed: boolean }
  | { web: false; overbook?: boolean };

export interface ReservedSlot {
  slotId: string;
  slotStart: string;
  slotEnd: string;
  /** Enregistrée avec la commande : le créneau désigne l'atelier. */
  shop: Shop;
}

const REFUSALS: Record<Refusal, string> = {
  'out-of-range': 'Cette date n’est pas ouverte à la réservation',
  'too-soon': 'Ce créneau est trop proche pour être préparé. Choisissez-en un autre',
  'same-day-closed': 'La commande pour aujourd’hui n’est plus possible. Choisissez une autre date',
};

const fits = (type: DeliveryType, slot: DeliverySlot) =>
  type === DeliveryType.LIVRAISON ? slot.allowsDelivery : slot.allowsPickup;

const view = (slot: DeliverySlot): SlotDto => ({
  id: slot.id,
  shop: slot.shop,
  weekday: slot.weekday,
  startTime: toHourMinute(slot.startTime),
  endTime: toHourMinute(slot.endTime),
  capacity: slot.capacity,
  allowsDelivery: slot.allowsDelivery,
  allowsPickup: slot.allowsPickup,
  isActive: slot.isActive,
});

/**
 * Créneaux et places. Les places prises se calculent depuis les commandes non
 * annulées : il n'y a aucun compteur à tenir à jour.
 */
/** L'index unique tranche, y compris entre deux demandes simultanées. */
const isDuplicateSlot = (error: unknown) =>
  error instanceof QueryFailedError &&
  (error.driverError as { constraint?: string }).constraint === 'UQ_delivery_slots_active_hours';

@Injectable()
export class SlotsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly settings: SettingsService,
  ) {}

  async bookingRules(): Promise<BookingRules> {
    const values = await this.settings.getAll();
    return {
      prepHours: values.prepHours,
      horizonDays: values.bookingHorizonDays,
      cutoffHour: values.sameDayCutoffHour,
    };
  }

  /**
   * Vérifie le créneau et verrouille sa date jusqu'à la fin de la transaction.
   * La commande doit être enregistrée dans cette même transaction.
   */
  async reserve(manager: EntityManager, request: SlotRequest, channel: SlotChannel): Promise<ReservedSlot> {
    const { slotId, date, type } = request;
    // Le site revient à l'étape du créneau d'après le code ; l'équipe garde le refus ordinaire
    const refused = (message: string) =>
      channel.web ? orderRefusal(OrderConflictCode.SLOT_UNAVAILABLE, message) : new BadRequestException(message);
    const slot = await manager.findOne(DeliverySlot, { where: { id: slotId } });
    if (!slot) throw refused('Ce créneau n’existe pas');
    // Une commande qui garde sa place n'est pas bloquée par un créneau retiré depuis
    const keeping = await this.holds(manager, request);
    if (!slot.isActive && !keeping) throw refused('Ce créneau n’existe pas');
    if (weekdayOf(date) !== slot.weekday) {
      throw refused('Ce créneau ne correspond pas à la date choisie');
    }
    if (request.shop && slot.shop !== request.shop) {
      throw refused('Ce créneau n’est pas dans la boutique de cette commande');
    }
    if (channel.web && !(await openShops(manager)).includes(slot.shop)) {
      throw refused('Ce créneau n’existe pas');
    }
    if (!fits(type, slot) && !keeping) {
      throw refused('Ce créneau ne propose pas ce mode de remise');
    }
    if (channel.web) {
      const refusal = webRefusal(date, slot.startTime, channel.rules, channel.sameDayAllowed);
      if (refusal) throw orderConflict(OrderConflictCode.SLOT_UNAVAILABLE, REFUSALS[refusal]);
    }

    await manager.query(
      'INSERT INTO slot_days (slot_id, date) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [slotId, date],
    );
    const day = await manager.findOneOrFail(SlotDay, {
      where: { slotId, date },
      lock: { mode: 'pessimistic_write' },
    });
    // Lu après le verrou : une fermeture en cours est alors visible
    const closed = await manager.existsBy(ClosedDate, { date, shop: slot.shop });
    const capacity = closed ? 0 : (day.capacity ?? slot.capacity);
    const taken = (await this.takenPlaces(manager, date, date, request.excludeOrderId)).get(`${date} ${slotId}`) ?? 0;
    if (taken + Math.max(1, request.quantity) > capacity && (channel.web || !channel.overbook)) {
      if (channel.web) throw orderConflict(OrderConflictCode.SLOT_FULL, 'Ce créneau est complet. Choisissez-en un autre');
      throw new ConflictException(`Créneau complet : ${taken} place(s) prise(s) sur ${capacity}. Confirmez le dépassement`);
    }
    return { slotId, slotStart: toHourMinute(slot.startTime), slotEnd: toHourMinute(slot.endTime), shop: slot.shop };
  }

  async availability(query: AvailabilityQueryDto): Promise<AvailableSlotDto[]> {
    const rules = await this.bookingRules();
    const today = shopDay();
    const from = query.from < today ? today : query.from;
    const last = addDays(today, rules.horizonDays);
    const to = query.to > last ? last : query.to;
    const shop = await this.shopFor(query);
    if (!(await openShops(this.dataSource.manager)).includes(shop)) return [];
    const days = await this.days(from, to, shop);
    const sameDayAllowed = await this.allSameDay(query.bouquets);
    const paymentHours = query.prepaid === 'true' ? (await this.settings.getAll()).paymentHours : null;
    const result: AvailableSlotDto[] = [];
    for (const { date, slots } of days) {
      for (const { slot, capacity, taken } of slots) {
        if (!slot.isActive || !fits(query.type, slot) || capacity <= 0) continue;
        if (webRefusal(date, slot.startTime, rules, sameDayAllowed)) continue;
        if (paymentHours && !paymentDueAt(date, slot.startTime, { paymentHours, prepHours: rules.prepHours })) continue;
        const remaining = Math.max(0, capacity - taken);
        result.push({
          date,
          slotId: slot.id,
          startTime: toHourMinute(slot.startTime),
          endTime: toHourMinute(slot.endTime),
          available: remaining >= query.quantity,
          ...(remaining <= REMAINING_SHOWN_UP_TO && { remaining }),
        });
      }
    }
    return result;
  }

  /** Les horaires proposés, toutes boutiques ouvertes confondues : un horaire commun n'apparaît qu'une fois. */
  async week(): Promise<WeekSlotDto[]> {
    const open = await openShops(this.dataSource.manager);
    const slots = (await this.list())
      .filter((slot) => slot.isActive && open.includes(slot.shop))
      .map(({ weekday, startTime, endTime, allowsDelivery, allowsPickup }) => ({
        weekday, startTime, endTime, allowsDelivery, allowsPickup,
      }))
      .sort((a, b) => a.weekday - b.weekday || a.startTime.localeCompare(b.startTime));
    return [...new Map(slots.map((slot) => [JSON.stringify(slot), slot])).values()];
  }

  async list(): Promise<SlotDto[]> {
    const slots = await this.dataSource.manager.find(DeliverySlot, {
      order: { shop: 'DESC', weekday: 'ASC', startTime: 'ASC' },
    });
    return slots.map(view);
  }

  async create(dto: CreateSlotDto): Promise<SlotDto> {
    this.assertOrder(dto.startTime, dto.endTime);
    const slot = await this.unlessDuplicate(
      this.dataSource.manager.save(DeliverySlot, this.dataSource.manager.create(DeliverySlot, dto)),
    );
    return view(await this.find(slot.id));
  }

  /** Les commandes déjà prises gardent leurs heures. */
  async update(id: string, dto: UpdateSlotDto): Promise<SlotDto> {
    const slot = await this.find(id);
    this.assertOrder(dto.startTime ?? slot.startTime, dto.endTime ?? slot.endTime);
    const changes = Object.fromEntries(Object.entries(dto).filter(([, value]) => value !== undefined));
    if (Object.keys(changes).length) {
      await this.unlessDuplicate(this.dataSource.manager.update(DeliverySlot, id, changes));
    }
    return view(await this.find(id));
  }

  async calendar({ from, to, shop = Shop.MIDOUN }: SlotRangeDto): Promise<CalendarDayDto[]> {
    const days = await this.days(from, to, shop);
    return days.map(({ date, closed, slots }) => ({
      date,
      closed,
      slots: slots
        // Un créneau désactivé reste visible tant qu'il porte des commandes
        .filter(({ slot, taken }) => slot.isActive || taken > 0)
        .map(({ slot, capacity, taken, day }) => ({
          slotId: slot.id,
          shop: slot.shop,
          startTime: toHourMinute(slot.startTime),
          endTime: toHourMinute(slot.endTime),
          capacity,
          taken,
          exception: day?.capacity != null,
          note: day?.note ?? null,
          allowsDelivery: slot.allowsDelivery,
          allowsPickup: slot.allowsPickup,
        })),
    }));
  }

  async setDay(slotId: string, date: string, dto: SetSlotDayDto): Promise<CalendarDayDto> {
    const slot = await this.find(slotId);
    if (weekdayOf(date) !== slot.weekday) {
      throw new BadRequestException('Ce créneau ne correspond pas à la date choisie');
    }
    await this.saveDay(this.dataSource.manager, slotId, date, dto.capacity, dto.note);
    return (await this.calendar({ from: date, to: date, shop: slot.shop }))[0];
  }

  /** Ferme une date, et liste les commandes qu'elle porte déjà. */
  async closeDay(date: string, note?: string, shop?: Shop): Promise<ClosedDayDto> {
    // Sans boutique précisée, les deux ferment
    const shops = shop ? [shop] : SHOPS;
    return this.dataSource.transaction(async (manager) => {
      // Attend les réservations en cours sur cette date, pour les lister
      await manager.query(
        `INSERT INTO slot_days (slot_id, date)
         SELECT id, $1::date FROM delivery_slots WHERE weekday = $2 AND shop = ANY($3)
         ON CONFLICT (slot_id, date) DO UPDATE SET note = slot_days.note`,
        [date, weekdayOf(date), shops],
      );
      await manager.save(ClosedDate, shops.map((one) => ({ date, shop: one, note: note || null })));
      return { date, orders: await this.ordersOn(manager, date, shops) };
    });
  }

  /** Les commandes qu'une fermeture laisse à prévenir ou déplacer. Lecture seule : sert aussi avant de fermer. */
  dayOrders(date: string, shop?: Shop): Promise<ClosedDayOrderDto[]> {
    return this.ordersOn(this.dataSource.manager, date, shop ? [shop] : SHOPS);
  }

  private async ordersOn(manager: EntityManager, date: string, shops: readonly Shop[]): Promise<ClosedDayOrderDto[]> {
    const orders = await manager.query<
      { id: string; order_number: string; customer_name: string; customer_phone: string; shop: Shop; delivery_time: string | null }[]
    >(
      `SELECT id, order_number, customer_name, customer_phone, shop, delivery_time FROM orders
       WHERE delivery_date = $1 AND shop = ANY($2) AND status NOT IN ('CANCELLED', 'DELIVERED')
       ORDER BY delivery_time NULLS LAST, created_at`,
      [date, shops],
    );
    return orders.map((order) => ({
      id: order.id,
      orderNumber: order.order_number,
      customerName: order.customer_name,
      customerPhone: order.customer_phone,
      shop: order.shop,
      startTime: order.delivery_time && toHourMinute(order.delivery_time),
    }));
  }

  async reopenDay(date: string, shop?: Shop): Promise<void> {
    await this.dataSource.manager.delete(ClosedDate, { date, ...(shop && { shop }) });
  }

  private async saveDay(
    manager: EntityManager, slotId: string, date: string, capacity: number | null, note?: string,
  ): Promise<void> {
    await manager.query(
      `INSERT INTO slot_days (slot_id, date, capacity, note) VALUES ($1, $2, $3, $4)
       ON CONFLICT (slot_id, date) DO UPDATE SET capacity = EXCLUDED.capacity, note = EXCLUDED.note`,
      [slotId, date, capacity, note || null],
    );
  }

  private async holds(manager: EntityManager, { excludeOrderId, slotId, date }: SlotRequest): Promise<boolean> {
    if (!excludeOrderId) return false;
    const rows = await manager.query<unknown[]>(
      'SELECT 1 FROM orders WHERE id = $1 AND slot_id = $2 AND delivery_date = $3',
      [excludeOrderId, slotId, date],
    );
    return rows.length > 0;
  }

  /** Vrai sans liste : la règle est de toute façon revérifiée à la commande. */
  private async allSameDay(bouquets?: string): Promise<boolean> {
    if (!bouquets) return true;
    const ids = [...new Set(bouquets.split(','))];
    const count = await this.dataSource.manager.countBy(Bouquet, { id: In(ids), sameDayDelivery: true });
    return count === ids.length;
  }

  private async find(id: string): Promise<DeliverySlot> {
    const slot = await this.dataSource.manager.findOne(DeliverySlot, { where: { id } });
    if (!slot) throw new NotFoundException('Créneau introuvable');
    return slot;
  }

  private async unlessDuplicate<T>(write: Promise<T>): Promise<T> {
    try {
      return await write;
    } catch (error) {
      if (isDuplicateSlot(error)) throw new ConflictException('Un créneau actif existe déjà ce jour à ces heures');
      throw error;
    }
  }

  private assertOrder(start: string, end: string): void {
    if (toHourMinute(end) <= toHourMinute(start)) {
      throw new BadRequestException('La fin du créneau doit suivre son début');
    }
  }

  /** Les places prises, par `date créneau`. */
  private async takenPlaces(
    manager: EntityManager, from: string, to: string, excludeOrderId?: string,
  ): Promise<Map<string, number>> {
    const rows = await manager.query<{ slot_id: string; date: string; taken: string }[]>(
      `SELECT o.slot_id, to_char(o.delivery_date, 'YYYY-MM-DD') AS date,
              SUM(GREATEST(COALESCE(i.quantity, 0), 1)) AS taken
       FROM orders o
       LEFT JOIN LATERAL (
         SELECT SUM(quantity) AS quantity FROM order_items WHERE order_id = o.id
       ) i ON true
       WHERE o.slot_id IS NOT NULL AND o.status <> 'CANCELLED'
         AND o.delivery_date BETWEEN $1 AND $2
         AND ($3::uuid IS NULL OR o.id <> $3::uuid)
       GROUP BY o.slot_id, o.delivery_date`,
      [from, to, excludeOrderId ?? null],
    );
    return new Map(rows.map((row) => [`${row.date} ${row.slot_id}`, Number(row.taken)]));
  }

  /** Livraison : la boutique de la zone. Retrait : celle demandée. */
  private async shopFor({ type, zone, shop }: AvailabilityQueryDto): Promise<Shop> {
    if (type === DeliveryType.LIVRAISON && zone) {
      const found = await this.dataSource.manager.findOne(DeliveryZone, { where: { name: zone, isActive: true } });
      if (found) return found.shop;
    }
    return shop ?? Shop.MIDOUN;
  }

  private async days(from: string, to: string, shop: Shop) {
    if (to < from) return [];
    if (to > addDays(from, MAX_RANGE_DAYS)) throw new BadRequestException('Période trop longue');
    const manager = this.dataSource.manager;
    const [slots, exceptions, closedDates, taken] = await Promise.all([
      manager.find(DeliverySlot, { where: { shop }, order: { startTime: 'ASC' } }),
      manager.createQueryBuilder(SlotDay, 'day').where('day.date BETWEEN :from AND :to', { from, to }).getMany(),
      manager.findBy(ClosedDate, { date: Between(from, to), shop }),
      this.takenPlaces(manager, from, to),
    ]);
    const closedSet = new Set(closedDates.map(({ date }) => date));
    const byDay = new Map(exceptions.map((day) => [`${day.date} ${day.slotId}`, day]));
    const result = [];
    for (let date = from; date <= to; date = addDays(date, 1)) {
      const closed = closedSet.has(date);
      result.push({
        date,
        closed,
        slots: slots
          .filter((slot) => slot.weekday === weekdayOf(date))
          .map((slot) => {
            const day = byDay.get(`${date} ${slot.id}`);
            return { slot, day, capacity: closed ? 0 : (day?.capacity ?? slot.capacity), taken: taken.get(`${date} ${slot.id}`) ?? 0 };
          }),
      });
    }
    return result;
  }
}
