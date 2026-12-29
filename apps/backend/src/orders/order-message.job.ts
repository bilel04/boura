import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, IsNull } from 'typeorm';
import { Delivery, DeliveryStatus } from '../deliveries/entities/delivery.entity';
import { EmailService } from '../email/email.service';
import { JobRegistry } from '../jobs/job-registry';
import { JobHandler, JobPayloads, JobType, OrderMessageKind } from '../jobs/job.types';
import { emailBrand } from '../email/templates/brand';
import { PaymentDetailsService } from '../payments/payment-details.service';
import { ShopInfoService } from '../shop-info/shop-info.service';
import type { OrderMessagesDto } from './dto/order-messages.dto';
import { OrderRefund } from './entities/order-refund.entity';
import { DeliveryType, Order, OrderStatus } from './entities/order.entity';
import {
  awaitsPayment, MESSAGE_TITLES, MessageFacts, messageLines, MessageKind, missingPayTo,
} from './order-messages';
import { appointmentRef } from './order-notice';
import { orderReceivedPayload } from './order-received';
import { trackingUrl } from './tracking-url';

const CLOSED = [OrderStatus.DELIVERED, OrderStatus.CANCELLED];

type StepKind = Exclude<OrderMessageKind, 'RECEIVED'>;
const STATUS: Record<StepKind, string> = {
  OUT: 'En route', DELIVERED: 'Remise', CANCELLED: 'Annulée', REFUNDED: 'Remboursement', MOVED: 'Créneau modifié',
};

/** Seuls ces deux messages font avancer la frise. */
function stepOf(kind: StepKind, { deliveryType }: Order) {
  if (kind !== 'OUT' && kind !== 'DELIVERED') return undefined;
  return {
    current: kind === 'OUT' ? 'en-route' as const : 'remise' as const,
    delivery: deliveryType === DeliveryType.LIVRAISON,
  };
}

/**
 * Les messages d'étape au client : envoyés par e-mail depuis la file, ou préparés
 * pour WhatsApp quand la commande n'a pas d'adresse.
 */
@Injectable()
export class OrderMessageJob implements JobHandler<JobType.ORDER_MESSAGE>, OnModuleInit {
  constructor(
    private readonly registry: JobRegistry,
    private readonly dataSource: DataSource,
    private readonly emailService: EmailService,
    private readonly details: PaymentDetailsService,
    private readonly configService: ConfigService,
    private readonly shopInfo: ShopInfoService,
  ) {}

  onModuleInit(): void {
    this.registry.register(JobType.ORDER_MESSAGE, this);
  }

  async run({ orderId, kind, ref }: JobPayloads[JobType.ORDER_MESSAGE], { id }: { id: string }): Promise<void> {
    const facts = await this.facts(orderId, kind === 'REFUNDED' ? ref : undefined);
    // Les destinataires ne sont jamais écrits : seule l'adresse de l'acheteur sert
    if (!facts?.order.customerEmail) return;
    const { order, handedOver, refund, out } = facts;
    // Un message devenu faux ne part pas : l'état est relu
    const stillTrue: Record<typeof kind, boolean> = {
      RECEIVED: order.status === OrderStatus.PENDING || order.status === OrderStatus.DRAFT,
      OUT: out && order.status === OrderStatus.READY,
      DELIVERED: order.status === OrderStatus.DELIVERED,
      CANCELLED: order.status === OrderStatus.CANCELLED,
      REFUNDED: !!refund,
      MOVED: !CLOSED.includes(order.status) && appointmentRef(order) === ref,
    };
    if (!stillTrue[kind]) return;
    if (kind === 'RECEIVED') {
      await this.emailService.sendOrderReceived(orderReceivedPayload(order, {
        config: this.configService, shopInfo: await this.shopInfo.get(),
      }), id);
      return;
    }
    await this.emailService.sendOrderMessage({
      customerEmail: order.customerEmail,
      customerName: order.customerName,
      orderNumber: order.orderNumber,
      title: MESSAGE_TITLES[kind],
      status: STATUS[kind],
      step: stepOf(kind, order),
      ...emailBrand(this.configService, await this.shopInfo.get()),
      lines: messageLines(kind, { order, handedOver, refund }),
      secureUrl: trackingUrl(this.configService, order),
    }, id);
  }

  async describe({ orderId, kind }: JobPayloads[JobType.ORDER_MESSAGE]): Promise<string> {
    const order = await this.dataSource.manager.findOne(Order, {
      where: { id: orderId }, select: { id: true, orderNumber: true }, loadEagerRelations: false,
    });
    return `${MESSAGE_TITLES[kind]}, commande ${order?.orderNumber ?? 'supprimée'}`;
  }

  /** Les messages qui disent vrai maintenant, à copier dans WhatsApp. Rien n'est tracé. */
  async preview(orderId: string): Promise<OrderMessagesDto> {
    const facts = await this.facts(orderId);
    if (!facts) throw new NotFoundException('Commande introuvable');
    const { order, out, refund } = facts;
    const kinds: MessageKind[] = [];
    if (order.status === OrderStatus.PENDING || order.status === OrderStatus.DRAFT) kinds.push('RECEIVED');
    if (awaitsPayment(order)) kinds.push('RECEIVED', 'REMINDER');
    if ([OrderStatus.CONFIRMED, OrderStatus.PREPARING, OrderStatus.READY].includes(order.status)) {
      if (out) kinds.push('OUT');
      kinds.push('CONFIRMED');
    }
    if (order.status === OrderStatus.DELIVERED) kinds.push('DELIVERED');
    if (order.status === OrderStatus.CANCELLED) kinds.push('CANCELLED');
    if (refund) kinds.push('REFUNDED');
    if (!CLOSED.includes(order.status)) kinds.push('MOVED');

    const payTo = awaitsPayment(order) ? await this.details.get() : undefined;
    const link = trackingUrl(this.configService, order);
    return {
      phone: order.customerPhone ?? '',
      customerName: order.customerName,
      messages: kinds.map((kind) => {
        const blocked = kind === 'REMINDER' || (kind === 'RECEIVED' && awaitsPayment(order))
          ? missingPayTo(order, payTo)
          : null;
        return {
          kind,
          label: MESSAGE_TITLES[kind],
          blocked,
          text: blocked ? '' : [
            `Bonjour ${order.customerName},`,
            ...messageLines(kind, { ...facts, payTo }),
            `Suivi : ${link}`,
            'Boura, Djerba',
          ].join('\n'),
        };
      }),
    };
  }

  private async facts(orderId: string, refundId?: string): Promise<(MessageFacts & { out: boolean }) | null> {
    const manager = this.dataSource.manager;
    const order = await manager.findOne(Order, { where: { id: orderId } });
    if (!order) return null;
    const [refund] = await manager.find(OrderRefund, {
      where: { orderId, voidedAt: IsNull(), ...(refundId ? { id: refundId } : {}) },
      order: { refundedAt: 'DESC' },
      take: 1,
    });
    const stops = await manager.find(Delivery, { where: { orderId } });
    const delivered = stops.find((stop) => stop.status === DeliveryStatus.DELIVERED);
    return {
      order,
      refund: refund ?? null,
      handedOver: delivered ? { to: delivered.deliveredTo, at: delivered.closedAt } : null,
      out: stops.some((stop) => stop.status === DeliveryStatus.OUT),
    };
  }
}
