import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { EmailService } from '../email/email.service';
import { JobRegistry } from '../jobs/job-registry';
import { JobHandler, JobPayloads, JobType } from '../jobs/job.types';
import { NotificationType } from '../notifications/entities/notification.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { MoneyTransfer, TransferStatus } from '../payments/entities/money-transfer.entity';
import { PaymentDetailsService } from '../payments/payment-details.service';
import { ShopInfoService } from '../shop-info/shop-info.service';
import { Order, OrderStatus, PaymentChoice } from './entities/order.entity';
import { PaymentStatus } from './enums/payment-status.enum';
import { createStatusEvent } from './status-history';
import { missingPayTo } from './order-messages';
import { announce } from './order-notice';
import { orderReceivedPayload } from './order-received';
import { trackingUrl } from './tracking-url';

/** Le travail ne vaut que pour l'échéance qui l'a fait naître. */
const stillDue = (order: Order | null, dueAt: string): order is Order =>
  order?.status === OrderStatus.AWAITING_PAYMENT && order.paymentDueAt?.toISOString() === dueAt;

/** Dit au client quoi payer, à la commande, à mi-délai et après un mandat refusé. */
@Injectable()
export class PaymentRequestJob implements JobHandler<JobType.PAYMENT_REQUEST>, OnModuleInit {
  constructor(
    private readonly registry: JobRegistry,
    private readonly dataSource: DataSource,
    private readonly emailService: EmailService,
    private readonly details: PaymentDetailsService,
    private readonly configService: ConfigService,
    private readonly shopInfo: ShopInfoService,
  ) {}

  onModuleInit(): void {
    this.registry.register(JobType.PAYMENT_REQUEST, this);
  }

  async run({ orderId, kind, dueAt }: JobPayloads[JobType.PAYMENT_REQUEST], { id }: { id: string }): Promise<void> {
    const order = await this.dataSource.manager.findOne(Order, { where: { id: orderId } });
    if (!stillDue(order, dueAt) || !order.customerEmail) return;
    // Rappeler de payer à qui l'a déjà fait inquiète pour rien
    if (kind === 'REMINDER') {
      const declared = await this.dataSource.manager.existsBy(MoneyTransfer, { orderId, status: TransferStatus.DECLARED });
      if (declared || order.paidAmount > 0) return;
    }
    const payTo = await this.details.get();
    const { beneficiary, rib, iban } = payTo;
    // Des consignes sans bénéficiaire ne partent pas : l'envoi échoue et l'admin est alerté
    const missing = missingPayTo(order, { beneficiary, rib });
    if (missing) throw new Error(missing);
    if (kind === 'INSTRUCTIONS') {
      await this.emailService.sendOrderReceived(orderReceivedPayload(order, {
        config: this.configService, shopInfo: await this.shopInfo.get(), payTo,
      }), id);
      return;
    }
    await this.emailService.sendPaymentRequest({
      kind,
      customerEmail: order.customerEmail,
      customerName: order.customerName,
      orderNumber: order.orderNumber,
      choice: order.paymentChoice ?? PaymentChoice.SHOP,
      amountDue: Math.max(0, order.finalAmount - order.paidAmount),
      dueAt: new Date(dueAt),
      beneficiary,
      rib,
      iban,
      secureUrl: trackingUrl(this.configService, order),
    }, id);
  }

  async describe({ orderId }: JobPayloads[JobType.PAYMENT_REQUEST]): Promise<string> {
    const order = await this.dataSource.manager.findOne(Order, {
      where: { id: orderId }, select: { id: true, orderNumber: true }, loadEagerRelations: false,
    });
    return order ? `Paiement attendu, commande ${order.orderNumber}` : 'Paiement attendu, commande supprimée';
  }
}

/**
 * À l'échéance, la commande impayée est annulée et la place rendue. Un paiement
 * déclaré ou commencé n'est jamais annulé seul : l'équipe décide.
 */
@Injectable()
export class PaymentExpiryJob implements JobHandler<JobType.PAYMENT_EXPIRY>, OnModuleInit {
  constructor(
    private readonly registry: JobRegistry,
    private readonly dataSource: DataSource,
    private readonly notifications: NotificationsService,
  ) {}

  onModuleInit(): void {
    this.registry.register(JobType.PAYMENT_EXPIRY, this);
  }

  async run({ orderId, dueAt }: JobPayloads[JobType.PAYMENT_EXPIRY]): Promise<void> {
    await this.notifications.transaction(async (manager, notify) => {
      // Le verrou départage l'expiration et le paiement arrivé au même instant
      const order = await manager.findOne(Order, {
        where: { id: orderId }, loadEagerRelations: false, lock: { mode: 'pessimistic_write' },
      });
      if (!stillDue(order, dueAt) || order.paymentStatus === PaymentStatus.PAID) return;
      const alert = {
        orderId, orderNumber: order.orderNumber,
        customerName: order.customerName, totalAmount: order.totalAmount,
      };
      const declared = await manager.existsBy(MoneyTransfer, { orderId, status: TransferStatus.DECLARED });
      if (declared || order.paidAmount > 0) {
        await notify(NotificationType.PAYMENT_OVERDUE, alert);
        return;
      }
      const { statusHistory } = await manager.findOneOrFail(Order, {
        where: { id: orderId }, select: { id: true, statusHistory: true }, loadEagerRelations: false,
      });
      await manager.update(Order, orderId, {
        status: OrderStatus.CANCELLED,
        closedAt: new Date(),
        cancelReason: 'Paiement non reçu à l’échéance',
        statusHistory: [...(statusHistory ?? []), createStatusEvent(OrderStatus.CANCELLED, 'Paiement non reçu à l’échéance')],
      });
      await announce(manager, orderId, 'CANCELLED');
      await notify(NotificationType.ORDER_CANCELLED, alert);
    });
  }

  async describe({ orderId }: JobPayloads[JobType.PAYMENT_EXPIRY]): Promise<string> {
    const order = await this.dataSource.manager.findOne(Order, {
      where: { id: orderId }, select: { id: true, orderNumber: true }, loadEagerRelations: false,
    });
    return order ? `Échéance de paiement, commande ${order.orderNumber}` : 'Échéance de paiement, commande supprimée';
  }
}
