import { BadRequestException, Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PaymentsService, refundableCents } from '../payments/payments.service';
import { DataSource } from 'typeorm';
import { NotificationType } from '../notifications/entities/notification.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { StockService } from '../stock/stock.service';
import { SlotsService } from '../slots/slots.service';
import { announce, announceConfirmed, slotRef } from './order-notice';
import { MIN_PAYMENT_HOURS, paymentDueAt } from '../payments/payment-due';
import { schedulePayment } from '../payments/payment-schedule';
import { SettingsService } from '../settings/settings.service';
import { RescheduleOrderDto } from './dto/reschedule-order.dto';
import { assertNotOut, closeByShop, releaseDeliveries } from '../deliveries/order-deliveries';
import { ApplyDiscountDto } from './dto/apply-discount.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { OrderItem } from './entities/order-item.entity';
import { DeliveryType, Order, OrderStatus } from './entities/order.entity';
import { PaymentStatus } from './enums/payment-status.enum';
import { discountAmounts } from './order-amounts';
import { OrderQueriesService } from './order-queries.service';
import { takeOrderStock } from './order-stock';
import { canTransition, preparationStarted } from './order-transitions';
import { createStatusEvent } from './status-history';

/** La vie d'une commande enregistrée : ses changements de statut et sa remise. */
@Injectable()
export class OrderLifecycleService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly notifications: NotificationsService,
    private readonly stock: StockService,
    private readonly queries: OrderQueriesService,
    private readonly payments: PaymentsService,
    private readonly slots: SlotsService,
    private readonly settings: SettingsService,
  ) {}

  async updateStatus(
    id: string,
    updateStatusDto: UpdateStatusDto,
    userId?: string,
    // Contrôle propre à l'appelant, fait sous le verrou de la commande
    check?: (current: Pick<Order, 'status' | 'shop'>) => void,
  ): Promise<Order> {
    const newStatus = updateStatusDto.status;
    await this.notifications.transaction(async (manager, notify) => {
      const current = await manager.findOne(Order, {
        where: { id },
        select: {
          id: true,
          orderNumber: true,
          customerName: true,
          totalAmount: true,
          shop: true,
          status: true,
          statusHistory: true,
          paidAmount: true,
          refundedAmount: true,
          refundPending: true,
          stockTakenAt: true,
        },
        loadEagerRelations: false,
        lock: { mode: 'pessimistic_write' },
      });
      if (!current) throw new NotFoundException(`Commande ${id} introuvable`);
      check?.(current);
      if (!canTransition(current.status, newStatus)) {
        throw new BadRequestException(`Transition de ${current.status} vers ${newStatus} non autorisée`);
      }
      let notes = updateStatusDto.notes;
      let refundPending = false;
      let stockTakenAt = current.stockTakenAt ?? null;
      // « Revenir » depuis l'atelier : les tiges rentrent, rien n'est annoncé au client
      const undone = newStatus === OrderStatus.CONFIRMED && current.status === OrderStatus.PREPARING;
      // Partie en livraison : elle ne retourne pas à l'atelier
      if (undone || newStatus === OrderStatus.PREPARING) await assertNotOut(manager, id);
      if (newStatus === OrderStatus.DELIVERED) await closeByShop(manager, id);
      if (undone) {
        await this.stock.returnForOrder(manager, current, 'remise à préparer');
        stockTakenAt = null;
      }
      if (newStatus === OrderStatus.CONFIRMED && !undone) {
        // Une réservation sans article ne réserve aucun stock et vaut zéro
        if ((await manager.count(OrderItem, { where: { orderId: id } })) === 0) {
          throw new BadRequestException('Ajoutez au moins un article avant de confirmer la commande');
        }
      }
      // Les fleurs sortent quand l'atelier commence, une seule fois
      if (newStatus === OrderStatus.PREPARING && !stockTakenAt) {
        await takeOrderStock(this.stock, manager, current, notify);
        stockTakenAt = new Date();
      }
      if (newStatus === OrderStatus.CANCELLED) {
        // Avant préparation les tiges sont intactes ; ensuite, seul l'admin le sait
        const started = preparationStarted(current.status);
        if (started && !updateStatusDto.stockDisposition) {
          throw new BadRequestException(
            'La préparation a commencé : indiquez si le stock est remis ou perdu',
          );
        }
        if (started && updateStatusDto.stockDisposition === 'LOSS') {
          notes = [notes, 'Stock non remis (perte)'].filter(Boolean).join(' — ');
        } else {
          await this.stock.returnForOrder(manager, current);
          stockTakenAt = null;
        }

        const owed = refundableCents(current);
        if (owed > 0) {
          const choice = updateStatusDto.refundChoice;
          const reason = updateStatusDto.refundReason?.trim();
          if (!choice || !reason) {
            throw new BadRequestException(
              'Cette commande est payée : indiquez ce que devient l’argent, avec un motif',
            );
          }
          // Un encaissement a pu arriver depuis l'ouverture de l'écran : on n'inscrit
          // jamais en caisse une somme que la personne n'a pas vue
          const seen = updateStatusDto.refundAmount;
          if ((choice === 'NOW' && seen === undefined) || (seen !== undefined && Math.round(seen * 100) !== owed)) {
            throw new ConflictException(
              `Le montant encaissé est de ${(owed / 100).toFixed(2)} TND : vérifiez avant de confirmer`,
            );
          }
          if (choice === 'NOW') {
            await this.payments.writeRefund(manager, current, {
              amountCents: owed,
              reason,
              requestId: randomUUID(),
              createdBy: userId,
              handedTo: updateStatusDto.refundHandedTo,
              shop: updateStatusDto.refundShop,
              cancelling: true,
            });
          }
          refundPending = choice === 'LATER';
          const label = { NOW: 'Remboursée', LATER: 'À rembourser', NONE: 'Non remboursée' }[choice];
          notes = [notes, `${label} : ${reason}`].filter(Boolean).join(' — ');
        }
      }
      await manager.update(Order, id, {
        status: newStatus,
        stockTakenAt,
        ...(newStatus === OrderStatus.CANCELLED || newStatus === OrderStatus.DELIVERED
          ? { closedAt: new Date() }
          : {}),
        // Le motif saisi pour l'annulation est le seul texte de ce geste que le client lit
        ...(newStatus === OrderStatus.CANCELLED
          ? { refundPending, cancelReason: (updateStatusDto.refundReason ?? updateStatusDto.notes)?.trim() || null }
          : {}),
        statusHistory: [
          ...(current.statusHistory ?? []),
          createStatusEvent(newStatus, notes, userId),
        ],
      });
      const alert = {
        orderId: current.id,
        orderNumber: current.orderNumber,
        customerName: current.customerName,
        totalAmount: current.totalAmount,
      };
      if (newStatus === OrderStatus.CONFIRMED && !undone) {
        await notify(NotificationType.DRAFT_ORDER_CONFIRMED, alert);
        // La boutique a validé : c'est maintenant, et pas avant, que le client l'apprend
        await announceConfirmed(manager, id);
      }
      if (newStatus === OrderStatus.DELIVERED) await announce(manager, id, 'DELIVERED');
      if (newStatus === OrderStatus.CANCELLED) {
        await announce(manager, id, 'CANCELLED');
        await notify(NotificationType.ORDER_CANCELLED, alert);
      }
    });
    this.notifications.workshopChanged();

    return this.queries.findOne(id);
  }

  /** La consigne que lit l'atelier ; la note interne reste à l'admin. */
  async setWorkshopNote(id: string, note: string): Promise<Order> {
    const { affected } = await this.dataSource
      .getRepository(Order)
      .update(id, { workshopNote: note || null });
    if (!affected) throw new NotFoundException(`Commande ${id} introuvable`);
    this.notifications.workshopChanged();
    return this.queries.findOne(id);
  }

  /** Déplace une commande : le nouveau créneau est pris et l'ancien rendu d'un seul geste. */
  async reschedule(id: string, dto: RescheduleOrderDto): Promise<Order> {
    const { paymentHours, prepHours } = await this.settings.getAll();
    await this.dataSource.transaction(async (manager) => {
      const order = await manager.findOne(Order, {
        where: { id },
        select: { id: true, status: true, deliveryType: true, paymentDueAt: true, deliveryDate: true, slotId: true, slotStart: true, shop: true },
        loadEagerRelations: false,
        lock: { mode: 'pessimistic_write' },
      });
      if (!order) throw new NotFoundException(`Commande ${id} introuvable`);
      if (order.status === OrderStatus.DELIVERED || order.status === OrderStatus.CANCELLED) {
        throw new BadRequestException('Cette commande est terminée : elle ne se déplace plus');
      }
      // Déplacée, elle quitte la tournée où elle était
      if (dto.deliveryDate !== String(order.deliveryDate).slice(0, 10) || dto.slotId !== order.slotId) {
        await releaseDeliveries(manager, id);
      }
      const items = await manager.find(OrderItem, { where: { orderId: id }, select: { id: true, quantity: true } });
      const slot = await this.slots.reserve(
        manager,
        {
          slotId: dto.slotId,
          date: dto.deliveryDate,
          type: order.deliveryType,
          quantity: items.reduce((sum, item) => sum + item.quantity, 0),
          excludeOrderId: id,
        },
        { web: false, overbook: dto.overbook },
      );
      await manager.update(Order, id, {
        deliveryDate: dto.deliveryDate as unknown as Date,
        deliveryTime: slot.slotStart,
        ...slot,
      });
      // Le client n'est prévenu que si son rendez-vous change : jour, heure, ou boutique de retrait
      const after = slotRef({ deliveryDate: dto.deliveryDate as unknown as Date, slotStart: slot.slotStart, shop: slot.shop });
      const sameForClient = order.deliveryType === DeliveryType.MAGASIN
        ? after === slotRef(order)
        : after.split('|', 2).join() === slotRef(order).split('|', 2).join();
      if (!sameForClient) await announce(manager, id, 'MOVED', { ref: after, once: `${after}:${Date.now()}` });
      // Une commande avancée ne garde pas une échéance postérieure à sa préparation
      if (order.status === OrderStatus.AWAITING_PAYMENT && order.paymentDueAt) {
        const due = paymentDueAt(dto.deliveryDate, slot.slotStart, { paymentHours, prepHours })
          ?? new Date(Date.now() + MIN_PAYMENT_HOURS * 3_600_000);
        if (due < order.paymentDueAt) {
          await manager.update(Order, id, { paymentDueAt: due });
          await schedulePayment(manager, id, due, 'INSTRUCTIONS');
        }
      }
    });
    this.notifications.workshopChanged();
    return this.queries.findOne(id);
  }

  async applyDiscount(id: string, dto: ApplyDiscountDto): Promise<Order> {
    return this.dataSource.transaction(async (manager) => {
      const order = await manager.findOne(Order, {
        where: { id }, loadEagerRelations: false, lock: { mode: 'pessimistic_write' },
      });
      if (!order) throw new NotFoundException(`Commande ${id} introuvable`);
      if (
        order.status === OrderStatus.DRAFT ||
        order.status === OrderStatus.CANCELLED ||
        order.status === OrderStatus.DELIVERED ||
        order.paymentStatus === PaymentStatus.PAID
      ) {
        throw new BadRequestException('La remise est indisponible pour cette commande');
      }

      const { discountCents, finalCents, paidCents } = discountAmounts(order, dto.discountAmount);
      const paymentStatus = finalCents === paidCents ? PaymentStatus.PAID : order.paymentStatus;
      await manager.update(Order, id, {
        discountAmount: discountCents / 100,
        discountNotes: dto.discountNotes ?? '',
        finalAmount: finalCents / 100,
        paymentStatus,
      });

      return manager.findOneOrFail(Order, { where: { id }, relations: ['items'] });
    });
  }
}
