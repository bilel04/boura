import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { NotificationType } from '../notifications/entities/notification.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { PaymentMethod } from '../orders/entities/order-payment.entity';
import { Order, OrderStatus, PaymentChoice } from '../orders/entities/order.entity';
import { SettingsService } from '../settings/settings.service';
import type { CollectTransferDto, DeclareTransferDto, OrderPaymentInfoDto, TransferDto } from './dto/transfer.dto';
import { MoneyTransfer, TransferService, TransferStatus } from './entities/money-transfer.entity';
import { PaymentDetailsService } from './payment-details.service';
import { MIN_PAYMENT_HOURS, paymentDueAt } from './payment-due';
import { schedulePayment } from './payment-schedule';
import { PaymentsService } from './payments.service';
import { tokenMatches } from '../orders/tracking-token.vault';
import { trackingExpired } from '../orders/tracking-access';

const METHODS: Record<TransferService, PaymentMethod> = {
  [TransferService.WESTERN_UNION]: PaymentMethod.WESTERN_UNION,
  [TransferService.MONEYGRAM]: PaymentMethod.MONEYGRAM,
};

/** La référence permet de retirer l'argent : une fois traitée, il n'en reste que la fin. */
const masked = (reference: string | null) => reference && `••••${reference.slice(-4)}`;

const toDto = (transfer: MoneyTransfer): TransferDto => ({
  id: transfer.id,
  service: transfer.service,
  reference: transfer.reference,
  senderName: transfer.senderName,
  country: transfer.country,
  status: transfer.status,
  rejectionReason: transfer.rejectionReason,
  createdAt: transfer.createdAt,
  handledAt: transfer.handledAt,
});

/** Mandats : annoncés par l'acheteur, retirés ou refusés par l'équipe. */
@Injectable()
export class TransfersService {
  private readonly logger = new Logger(TransfersService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly notifications: NotificationsService,
    private readonly payments: PaymentsService,
    private readonly details: PaymentDetailsService,
    private readonly settings: SettingsService,
  ) {}

  async paymentInfo(orderNumber: string, token: string): Promise<OrderPaymentInfoDto> {
    const order = await this.byLink(this.dataSource.manager, orderNumber, token);
    if (!order.paymentChoice) throw new NotFoundException('Aucun paiement d’avance sur cette commande');
    const awaiting = order.status === OrderStatus.AWAITING_PAYMENT;
    const last = await this.dataSource.manager.findOne(MoneyTransfer, {
      where: { orderId: order.id }, order: { createdAt: 'DESC' },
    });
    const needsAccount = awaiting && order.paymentChoice !== PaymentChoice.SHOP;
    const { beneficiary, rib, iban } = needsAccount ? await this.details.get() : { beneficiary: '', rib: '', iban: '' };
    return {
      choice: order.paymentChoice,
      awaiting,
      dueAt: order.paymentDueAt,
      amountDue: awaiting ? Math.max(0, Math.round((order.finalAmount - order.paidAmount) * 100) / 100) : 0,
      ...(needsAccount && { beneficiary }),
      ...(needsAccount && order.paymentChoice === PaymentChoice.BANK_TRANSFER && { rib, ...(iban && { iban }) }),
      ...(last && { transferStatus: last.status }),
    };
  }

  /** L'acheteur annonce son mandat, ou corrige celui qui attend. */
  async declare(orderNumber: string, dto: DeclareTransferDto): Promise<void> {
    await this.notifications.transaction(async (manager, notify) => {
      const { id } = await this.byLink(manager, orderNumber, dto.token);
      // Le verrou départage la saisie et l'annulation à l'échéance
      const order = await this.lock(manager, id);
      if (order.status !== OrderStatus.AWAITING_PAYMENT || order.paymentChoice !== PaymentChoice.MONEY_TRANSFER) {
        throw new BadRequestException('Cette commande n’attend pas de mandat');
      }
      const pending = await manager.findOne(MoneyTransfer, { where: { orderId: id, status: TransferStatus.DECLARED } });
      const fields = {
        service: dto.service, reference: dto.reference, senderName: dto.senderName, country: dto.country || null,
      };
      if (pending) {
        await manager.update(MoneyTransfer, pending.id, fields);
        return;
      }
      await manager.insert(MoneyTransfer, { orderId: id, ...fields });
      await notify(NotificationType.PAYMENT_DECLARED, {
        orderId: id, orderNumber: order.orderNumber,
        customerName: order.customerName, totalAmount: order.totalAmount,
      });
    });
  }

  async findByOrder(orderId: string): Promise<TransferDto[]> {
    const transfers = await this.dataSource.manager.find(MoneyTransfer, {
      where: { orderId }, order: { createdAt: 'ASC' },
    });
    return transfers.map(toDto);
  }

  /** L'argent est retiré à l'agence : le montant reçu entre en caisse. */
  async collect(orderId: string, transferId: string, dto: CollectTransferDto, userId: string): Promise<TransferDto> {
    return this.dataSource.transaction(async (manager) => {
      const order = await this.lock(manager, orderId);
      const transfer = await this.pending(manager, orderId, transferId);
      const payment = await this.payments.collectTransfer(
        manager, order, Math.round(dto.amount * 100), METHODS[transfer.service], userId, dto.shop,
      );
      await manager.update(MoneyTransfer, transfer.id, {
        status: TransferStatus.COLLECTED, paymentId: payment.id, reference: masked(transfer.reference),
        handledBy: userId, handledAt: new Date(),
      });
      this.logger.log(`Mandat retiré — commande ${order.orderNumber} — ${dto.amount} TND`);
      return toDto(await manager.findOneByOrFail(MoneyTransfer, { id: transfer.id }));
    });
  }

  /** L'agence refuse la référence : l'acheteur est prévenu et reçoit un nouveau délai. */
  async reject(orderId: string, transferId: string, reason: string, userId: string): Promise<TransferDto> {
    const { paymentHours, prepHours } = await this.settings.getAll();
    return this.dataSource.transaction(async (manager) => {
      const order = await this.lock(manager, orderId);
      const transfer = await this.pending(manager, orderId, transferId);
      await manager.update(MoneyTransfer, transfer.id, {
        status: TransferStatus.REJECTED, rejectionReason: reason, reference: masked(transfer.reference),
        handledBy: userId, handledAt: new Date(),
      });
      if (order.status === OrderStatus.AWAITING_PAYMENT) {
        const slotDate = String(order.deliveryDate).slice(0, 10);
        const due = (order.slotStart && paymentDueAt(slotDate, order.slotStart, { paymentHours, prepHours }))
          || new Date(Date.now() + MIN_PAYMENT_HOURS * 3_600_000);
        await manager.update(Order, orderId, { paymentDueAt: due });
        await schedulePayment(manager, orderId, due, 'REJECTED');
      }
      return toDto(await manager.findOneByOrFail(MoneyTransfer, { id: transfer.id }));
    });
  }

  private async byLink(manager: EntityManager, orderNumber: string, token: string): Promise<Order> {
    const order = orderNumber
      ? await manager.findOne(Order, { where: { orderNumber }, loadEagerRelations: false })
      : null;
    if (!order || !tokenMatches(order.verificationToken, token) || trackingExpired(order)) throw new NotFoundException('Commande introuvable');
    return order;
  }

  private async lock(manager: EntityManager, orderId: string): Promise<Order> {
    const order = await manager.findOne(Order, {
      where: { id: orderId }, loadEagerRelations: false, lock: { mode: 'pessimistic_write' },
    });
    if (!order) throw new NotFoundException(`Commande ${orderId} introuvable`);
    return order;
  }

  /** Lu sous le verrou de la commande : un second clic trouve le mandat déjà traité. */
  private async pending(manager: EntityManager, orderId: string, id: string): Promise<MoneyTransfer> {
    const transfer = await manager.findOne(MoneyTransfer, { where: { id, orderId } });
    if (!transfer) throw new NotFoundException('Mandat introuvable');
    if (transfer.status !== TransferStatus.DECLARED) throw new BadRequestException('Ce mandat est déjà traité');
    return transfer;
  }
}
