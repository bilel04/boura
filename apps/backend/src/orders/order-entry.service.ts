import { orderConflict, OrderConflictCode } from '../common/order-conflict';
import { Shop } from '../common/shop';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { DeliveryZonesService } from '../delivery-zones/delivery-zones.service';
import { NotificationType } from '../notifications/entities/notification.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { paymentStatusFor } from '../payments/payment-amounts';
import { PaymentsService } from '../payments/payments.service';
import { StockService } from '../stock/stock.service';
import { SlotsService } from '../slots/slots.service';
import { ConfirmDraftWithItemsDto } from './dto/confirm-draft-with-items.dto';
import { CreateDraftOrderDto } from './dto/create-draft.dto';
import { CreateOrderDto } from './dto/create-order.dto';
import { CreateWalkInOrderDto } from './dto/create-walk-in-order.dto';
import { OrderItem } from './entities/order-item.entity';
import { orderFingerprint } from './order-fingerprint';
import { isTunisian } from '../common/phone';
import { shopDay } from '../common/shop-day';
import { DeliveryType, Order, OrderSource, OrderStatus, PaymentChoice } from './entities/order.entity';
import { assertChoiceAllowed } from './payment-choice';
import { PaymentDetailsService } from '../payments/payment-details.service';
import { paymentDueAt } from '../payments/payment-due';
import { schedulePayment } from '../payments/payment-schedule';
import { announce, announceConfirmed } from './order-notice';
import { SettingsService } from '../settings/settings.service';
import { PaymentStatus } from './enums/payment-status.enum';
import { takeOrderStock } from './order-stock';
import { confirmationAmounts, walkInAmounts } from './order-amounts';
import { insertSaleLines } from './sale-lines';
import { createStatusEvent } from './status-history';
import { buildWebOrderLines } from './web-order-lines';
import { assertPendingLimit } from './pending-limit';

/** Un retrait ou un achat pour soi ne garde rien sur un destinataire. */
function giftFields(dto: {
  isGift?: boolean; recipientName?: string; recipientPhone?: string;
  cardMessage?: string; cardAnonymous?: boolean;
}) {
  if (!dto.isGift) return { isGift: false, cardAnonymous: false };
  return {
    isGift: true,
    recipientName: dto.recipientName?.trim() || null,
    recipientPhone: dto.recipientPhone || null,
    cardMessage: dto.cardMessage?.trim() || null,
    cardAnonymous: !!dto.cardAnonymous,
  };
}

const quantityOf = (items: { quantity: number }[]) =>
  items.reduce((sum, item) => sum + item.quantity, 0);

/** Les quatre façons de saisir une commande : en ligne, réservation, sur place, confirmation. */
@Injectable()
export class OrderEntryService {
  private readonly logger = new Logger(OrderEntryService.name);

  constructor(
    private readonly deliveryZonesService: DeliveryZonesService,
    private readonly dataSource: DataSource,
    private readonly notifications: NotificationsService,
    private readonly stock: StockService,
    private readonly payments: PaymentsService,
    private readonly slots: SlotsService,
    private readonly paymentDetails: PaymentDetailsService,
    private readonly settings: SettingsService,
  ) {}

  async create(createOrderDto: CreateOrderDto): Promise<Order> {
    // Lus avant la transaction : une seconde connexion pendant celle-ci bloquerait le pool
    const rules = await this.slots.bookingRules();
    // Le total attendu se déduit du contenu : il ne distingue pas deux envois
    const { clientRequestId, expectedTotal, ...content } = createOrderDto;
    const fingerprint = orderFingerprint(content);
    const gift = giftFields(createOrderDto);
    if (
      createOrderDto.deliveryType === DeliveryType.LIVRAISON &&
      !gift.isGift && !isTunisian(createOrderDto.customerPhone)
    ) {
      throw new BadRequestException('Pour une livraison, indiquez un numéro tunisien à joindre');
    }
    const paymentChoice = createOrderDto.paymentChoice ?? PaymentChoice.CASH;
    const prepaid = paymentChoice !== PaymentChoice.CASH;
    assertChoiceAllowed(
      paymentChoice,
      { deliveryType: createOrderDto.deliveryType, isGift: gift.isGift },
      await this.paymentDetails.get(),
    );
    const { paymentHours } = await this.settings.getAll();
    return this.notifications.transaction(async (manager, notify) => {
      const saved = await this.alreadySaved(manager, clientRequestId, fingerprint);
      if (saved) return saved;
      // Après le renvoi : une commande déjà enregistrée n'est pas refusée parce qu'elle a atteint la limite
      await assertPendingLimit(manager, createOrderDto.customerEmail, createOrderDto.customerPhone);

      const { price: deliveryPrice, shop: zoneShop } = await this.deliveryFor(manager, createOrderDto).catch((error: unknown) => {
        if (!(error instanceof NotFoundException)) throw error;
        throw orderConflict(OrderConflictCode.ZONE_UNAVAILABLE, 'Cette zone n’est plus livrée. Choisissez-en une autre');
      });
      const { lines, sameDayAllowed } = await buildWebOrderLines(
        manager, createOrderDto.items, createOrderDto.deliveryDate === shopDay() ? createOrderDto.deliveryDate : null,
      );
      const slot = await this.slots.reserve(
        manager,
        {
          slotId: createOrderDto.slotId,
          date: createOrderDto.deliveryDate,
          type: createOrderDto.deliveryType,
          quantity: quantityOf(createOrderDto.items),
          // Une livraison se prépare dans la boutique de sa zone ; un retrait, dans celle du créneau
          shop: zoneShop ?? createOrderDto.shop,
        },
        { web: true, sameDayAllowed, rules },
      );
      const paymentDue = prepaid
        ? paymentDueAt(createOrderDto.deliveryDate, slot.slotStart, { paymentHours, prepHours: rules.prepHours })
        : null;
      if (prepaid && !paymentDue) {
        throw orderConflict(
          OrderConflictCode.SLOT_TOO_SOON_TO_PREPAY,
          'Ce créneau est trop proche pour un paiement d’avance. Choisissez-en un autre, ou payez à la remise',
        );
      }
      const status = prepaid ? OrderStatus.AWAITING_PAYMENT : OrderStatus.PENDING;
      const totalAmount =
        Math.round((lines.reduce((sum, line) => sum + line.subtotal, 0) + deliveryPrice) * 100) / 100;
      // Des frais de zone modifiés pendant la saisie ne passent pas sans que le client les voie
      if (expectedTotal !== undefined && Math.round(expectedTotal * 100) !== Math.round(totalAmount * 100)) {
        throw orderConflict(OrderConflictCode.PRICE_CHANGED, 'Le total a changé. Vérifiez-le avant de confirmer.');
      }

      // 2. Créer la commande
      const order = manager.create(Order, {
        customerName: createOrderDto.customerName,
        customerEmail: createOrderDto.customerEmail,
        customerPhone: createOrderDto.customerPhone,
        deliveryType: createOrderDto.deliveryType,
        deliveryAddress: createOrderDto.deliveryAddress,
        deliveryDate: new Date(createOrderDto.deliveryDate),
        deliveryTime: slot.slotStart,
        ...slot,
        deliveryNotes: createOrderDto.deliveryNotes,
        // Colonne obligatoire : un retrait au magasin n'a pas de zone
        deliveryZone: createOrderDto.deliveryZone ?? '',
        deliveryPrice,
        totalAmount,
        finalAmount: totalAmount,
        ...gift,
        clientRequestId,
        clientRequestHash: fingerprint,
        status,
        statusHistory: [createStatusEvent(status)],
        paymentChoice,
        paymentDueAt: paymentDue,
        paymentStatus: PaymentStatus.PENDING,
        orderSource: OrderSource.APP,
        createdBy: null,
      });

      const savedOrder = await manager.save(order);

      for (const line of lines) line.orderId = savedOrder.id;
      await manager.insert(OrderItem, lines);
      await notify(NotificationType.NEW_ORDER, {
        orderId: order.id,
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        totalAmount: order.totalAmount,
        itemCount: createOrderDto.items?.length ?? 0,
        deliveryZone: order.deliveryZone || DeliveryType.MAGASIN,
      });
      // « Commande confirmée » n'est dit qu'une fois payée quand le paiement est attendu d'avance
      if (paymentDue) await schedulePayment(manager, order.id, paymentDue, 'INSTRUCTIONS');
      else await announce(manager, order.id, 'RECEIVED');

      const finalOrder = await manager.findOne(Order, {
        where: { id: savedOrder.id },
        relations: ['items'],
      });

      if (!finalOrder) {
        throw new NotFoundException(
          `Commande avec ID ${savedOrder.id} introuvable`,
        );
      }

      this.logger.log(
        `Commande créée: ${finalOrder.orderNumber} - ${finalOrder.totalAmount} TND`,
      );

      return finalOrder;
    });
  }

  /** Deux envois du même identifiant passent l'un après l'autre : le second reçoit la commande du premier. */
  private async alreadySaved(manager: EntityManager, clientRequestId: string, fingerprint: string) {
    await manager.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [clientRequestId]);
    const previous = await manager.findOne(Order, {
      where: { clientRequestId },
      select: { id: true, clientRequestHash: true },
      loadEagerRelations: false,
    });
    if (!previous) return null;
    if (previous.clientRequestHash !== fingerprint) {
      throw orderConflict(OrderConflictCode.REQUEST_REUSED, 'Cette commande a déjà été envoyée avec un autre contenu');
    }
    return manager.findOneOrFail(Order, { where: { id: previous.id }, relations: ['items'] });
  }

  async createDraft({ clientRequestId, ...dto }: CreateDraftOrderDto, adminId: string): Promise<Order> {
    // La façon de saisir entre dans l'empreinte : un identifiant ne sert pas à deux d'entre elles
    const fingerprint = clientRequestId ? orderFingerprint({ entry: 'draft', ...dto }) : undefined;
    return this.dataSource.transaction(async (manager) => {
      if (clientRequestId) {
        const saved = await this.alreadySaved(manager, clientRequestId, fingerprint!);
        if (saved) return saved;
      }

      // ─── 1. Prix de livraison ────────────────────────────────────────────────
      const { price: deliveryPrice, shop: zoneShop } = await this.deliveryFor(manager, dto);

      const slot = await this.bookForAdmin(manager, dto, dto.shop ?? zoneShop);

      // ─── 2. Créer la commande DRAFT ──────────────────────────────────────────
      // Pas de vérification stock — les items ne sont pas encore choisis
      // Pas de déduction stock — elle se fera à la transition DRAFT -> CONFIRMED

      const totalAmount =
        dto.items?.reduce(
          (sum, item) => sum + item.quantity * item.unitPrice,
          0,
        ) ?? 0;

      // Pas d'acompte ici — géré séparément via POST /payments/deposit
      const order = new Order();
      order.customerName = dto.customerName;
      order.customerEmail = dto.customerEmail ?? '';
      order.customerPhone = dto.customerPhone;
      order.deliveryType = dto.deliveryType;
      order.shop = dto.shop ?? zoneShop ?? Shop.MIDOUN;
      order.deliveryAddress = dto.deliveryAddress ?? '';
      Object.assign(order, giftFields(dto));
      order.deliveryDate = new Date(dto.deliveryDate);
      order.deliveryTime = slot?.slotStart ?? (dto.deliveryTime || undefined);
      Object.assign(order, slot);
      order.deliveryNotes = dto.deliveryNotes ?? '';
      order.deliveryZone = dto.deliveryZone ?? '';
      order.deliveryPrice = deliveryPrice;
      order.totalAmount = totalAmount + deliveryPrice;
      order.finalAmount = totalAmount + deliveryPrice;
      order.discountAmount = 0;
      order.status = OrderStatus.DRAFT;
      order.statusHistory = [createStatusEvent(order.status, undefined, adminId)];
      order.paymentStatus = PaymentStatus.PENDING;
      order.orderSource = dto.orderSource;
      order.notes = dto.notes?.trim() || undefined;
      order.createdBy = adminId;
      order.clientRequestId = clientRequestId;
      order.clientRequestHash = fingerprint;
      const savedOrder = await manager.save(order);
      await announce(manager, savedOrder.id, 'RECEIVED');

      // ─── 3. Récupérer la commande complète ───────────────────────────────────
      const finalOrder = await manager.findOne(Order, {
        where: { id: savedOrder.id },
      });

      if (!finalOrder) {
        throw new NotFoundException(
          `Commande DRAFT avec ID ${savedOrder.id} introuvable`,
        );
      }

      this.logger.log(
        `Commande DRAFT créée: ${finalOrder.orderNumber} - ${finalOrder.customerName} - source: ${finalOrder.orderSource} - admin: ${adminId}`,
      );

      return finalOrder;
    });
  }

  async createWalkIn(
    { clientRequestId, ...dto }: CreateWalkInOrderDto,
    adminId: string,
  ): Promise<Order> {
    const fingerprint = clientRequestId ? orderFingerprint({ entry: 'walk-in', ...dto }) : undefined;
    if (!dto.items?.length) {
      throw new BadRequestException('Ajoutez au moins un article');
    }
    const items = dto.items;
    return this.notifications.transaction(async (manager, notify) => {
      // Avant tout effet : ni stock ni encaissement ne repartent pour un envoi déjà enregistré
      if (clientRequestId) {
        const saved = await this.alreadySaved(manager, clientRequestId, fingerprint!);
        if (saved) return saved;
      }

      // ─── 1. Prix de livraison ──────────────────────────────────────────────
      const { price: deliveryPrice, shop: zoneShop } = await this.deliveryFor(manager, dto);

      // ─── 2. Créer la commande directement CONFIRMED ────────────────────────
      const { grossCents, discountCents, finalCents, receivedCents } = walkInAmounts({
        items,
        deliveryPrice,
        discountAmount: dto.discountAmount,
        paymentAmount: dto.paymentAmount,
      });
      const paymentStatus = paymentStatusFor(receivedCents, finalCents);
      if (finalCents > 0 && dto.paymentStatus !== paymentStatus) {
        throw new BadRequestException('Le montant encaissé ne correspond pas au statut du paiement');
      }

      const totalAmount = grossCents / 100;
      const slot = await this.bookForAdmin(manager, dto, dto.shop ?? zoneShop);

      const order = manager.create(Order, {
        customerName: dto.customerName,
        customerEmail: dto.customerEmail ?? '',
        customerPhone: dto.customerPhone,
        deliveryType: dto.deliveryType,
        deliveryAddress: dto.deliveryAddress ?? '',
        ...giftFields(dto),
        deliveryDate: new Date(dto.deliveryDate),
        deliveryTime: slot?.slotStart ?? (dto.deliveryTime || undefined),
        ...slot,
        deliveryNotes: dto.deliveryNotes ?? '',
        // Le créneau désigne l'atelier ; à défaut, la boutique qui vend ou celle de la zone
        shop: slot?.shop ?? dto.shop ?? zoneShop ?? Shop.MIDOUN,
        deliveryZone: dto.deliveryZone ?? '',
        deliveryPrice,
        totalAmount,
        finalAmount: finalCents / 100,
        discountAmount: discountCents / 100,
        discountNotes: discountCents > 0 ? dto.discountNotes?.trim() : undefined,
        notes: dto.notes ?? '',
        status: OrderStatus.CONFIRMED,
        statusHistory: [createStatusEvent(OrderStatus.CONFIRMED, undefined, adminId)],
        paymentStatus,
        orderSource: dto.orderSource,
        createdBy: adminId,
        clientRequestId,
        clientRequestHash: fingerprint,
      });

      const savedOrder = await manager.save(order);

      // ─── 3. Articles ───────────────────────────────────────────────────────
      await insertSaleLines(manager, savedOrder.id, items);

      // ─── 4. Déduction stock ────────────────────────────────────────────────
      await takeOrderStock(this.stock, manager, savedOrder, notify);
      await manager.update(Order, savedOrder.id, { stockTakenAt: new Date() });

      // ─── 5. Paiement ───────────────────────────────────────────────────────
      await this.payments.collectAtSale(manager, savedOrder.id, {
        amountCents: receivedCents,
        totalPaidCents: receivedCents,
        status: paymentStatus,
        method: dto.paymentMethod,
        notes: dto.paymentNotes,
        createdBy: adminId,
        shop: dto.cashShop ?? savedOrder.shop,
      });

      await announceConfirmed(manager, savedOrder.id);

      // ─── 6. Alerte ─────────────────────────────────────────────────────────
      await notify(NotificationType.DRAFT_ORDER_CONFIRMED, {
        orderId: savedOrder.id,
        orderNumber: savedOrder.orderNumber,
        customerName: savedOrder.customerName,
        totalAmount,
      });

      return manager.findOneOrFail(Order, {
        where: { id: savedOrder.id },
        relations: ['items'],
      });
    });
  }

  async confirmDraftWithItems(
    draftId: string,
    dto: ConfirmDraftWithItemsDto,
    adminId?: string,
  ): Promise<Order> {
    return this.notifications.transaction(async (manager, notify) => {
      const draft = await manager.findOne(Order, {
        where: { id: draftId },
        select: {
          id: true,
          status: true,
          statusHistory: true,
          deliveryPrice: true,
          discountAmount: true,
          paidAmount: true,
          orderNumber: true,
          customerName: true,
          slotId: true,
          deliveryDate: true,
          deliveryType: true,
          shop: true,
        },
        loadEagerRelations: false,
        lock: { mode: 'pessimistic_write' },
      });
      if (!draft) throw new NotFoundException(`Commande ${draftId} introuvable`);
      if (draft.status !== OrderStatus.DRAFT) {
        throw new BadRequestException(`La commande n'est pas en statut DRAFT`);
      }

      if (draft.slotId) {
        await this.slots.reserve(
          manager,
          {
            slotId: draft.slotId,
            date: String(draft.deliveryDate),
            type: draft.deliveryType,
            quantity: quantityOf(dto.items),
            excludeOrderId: draft.id,
          },
          { web: false, overbook: dto.overbook },
        );
      }

      await manager
        .createQueryBuilder()
        .delete()
        .from(OrderItem)
        .where('order_id = :orderId', { orderId: draft.id })
        .execute();

      await insertSaleLines(manager, draft.id, dto.items);

      const discountAmount = dto.discountAmount ?? draft.discountAmount;
      const { totalCents, finalCents, paymentCents, paidCents } = confirmationAmounts({
        items: dto.items,
        deliveryPrice: draft.deliveryPrice,
        discountAmount,
        paidAmount: draft.paidAmount,
        paymentAmount: dto.paymentAmount,
      });
      const totalAmount = totalCents / 100;
      const paymentStatus = paymentStatusFor(paidCents, finalCents);

      await manager.update(Order, draft.id, {
        status: OrderStatus.CONFIRMED,
        statusHistory: [
          ...(draft.statusHistory ?? []),
          createStatusEvent(OrderStatus.CONFIRMED, undefined, adminId),
        ],
        totalAmount,
        finalAmount: finalCents / 100,
        discountAmount,
        ...(discountAmount > 0 && dto.discountNotes !== undefined && { discountNotes: dto.discountNotes.trim() }),
        paymentStatus,
        // L'acompte saisi avant de connaître le prix le dépasse : l'écart est à rendre
        ...(paidCents > finalCents ? { refundPending: true } : {}),
      });

      await this.payments.collectAtSale(manager, draft.id, {
        amountCents: paymentCents,
        totalPaidCents: paidCents,
        status: paymentStatus,
        method: dto.paymentMethod,
        notes: dto.paymentNotes,
        createdBy: adminId,
        shop: dto.shop ?? draft.shop,
      });
      await announceConfirmed(manager, draft.id);

      await notify(NotificationType.DRAFT_ORDER_CONFIRMED, {
        orderId: draft.id,
        orderNumber: draft.orderNumber,
        customerName: draft.customerName,
        totalAmount,
      });

      return manager.findOneOrFail(Order, {
        where: { id: draft.id },
        relations: ['items'],
      });
    });
  }

  private bookForAdmin(manager: EntityManager, dto: CreateDraftOrderDto, shop?: Shop) {
    if (!dto.slotId) return undefined;
    return this.slots.reserve(
      manager,
      {
        slotId: dto.slotId,
        date: dto.deliveryDate.slice(0, 10),
        type: dto.deliveryType,
        quantity: quantityOf(dto.items ?? []),
        // La boutique annoncée et celle du créneau doivent concorder
        shop,
      },
      { web: false, overbook: dto.overbook },
    );
  }

  private async deliveryFor(
    manager: EntityManager,
    { deliveryType, deliveryZone }: { deliveryType: DeliveryType; deliveryZone?: string },
  ): Promise<{ price: number; shop?: Shop }> {
    if (deliveryType !== DeliveryType.LIVRAISON) return { price: 0 };
    if (!deliveryZone) {
      throw new BadRequestException('La zone de livraison est requise');
    }
    const zone = await this.deliveryZonesService.findDeliverable(manager, deliveryZone);
    return { price: zone.price, shop: zone.shop };
  }
}
