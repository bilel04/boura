import { emailBrand } from '../email/templates/brand';
import { ShopInfoService } from '../shop-info/shop-info.service';
import { MoneyTransfer } from '../payments/entities/money-transfer.entity';
import { Delivery } from '../deliveries/entities/delivery.entity';
import { Injectable, OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { primaryOrigin } from '../common/origins';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { In, DataSource, IsNull, Raw, Repository } from 'typeorm';
import { EmailEntity } from '../email/entities/email.entity';
import { OrderPayment } from '../orders/entities/order-payment.entity';
import { OrderRefund } from '../orders/entities/order-refund.entity';
import { sameEmail } from '../users/find-by-email';
import { RATE_LIMITS } from '../common/rate-limit/rate-limit';
import { RateLimiterService } from '../common/rate-limit/rate-limiter.service';
import { cents } from '../orders/order-amounts';
import { EmailService } from '../email/email.service';
import { enqueue } from '../jobs/enqueue';
import { JobRegistry } from '../jobs/job-registry';
import { JobType, type JobRun } from '../jobs/job.types';
import { Order } from '../orders/entities/order.entity';

const EXPORT_TOKEN_PURPOSE = 'gdpr-export';
const EXPORT_TOKEN_TTL_MINUTES = 30;
// Un lien envoyé garde au moins la moitié de sa durée
const EXPORT_LINK_WINDOW_MS = (EXPORT_TOKEN_TTL_MINUTES / 2) * 60_000;

@Injectable()
export class GdprService implements OnModuleInit {
  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
    private readonly dataSource: DataSource,
    private readonly jobRegistry: JobRegistry,
    private readonly shopInfo: ShopInfoService,
    private readonly limiter: RateLimiterService,
  ) {}

  onModuleInit(): void {
    this.jobRegistry.register(JobType.DATA_EXPORT_LINK, {
      run: ({ email }, job) => this.sendExportLink(email, job),
      describe: ({ email }) => Promise.resolve(`Export de données · ${email}`),
      alertLabel: 'Export de données',
    });
  }

  // Secret dérivé : un jeton d'export ne peut pas servir de jeton d'accès, et inversement.
  private get tokenSecret(): string {
    return `${this.configService.getOrThrow<string>('JWT_SECRET')}:${EXPORT_TOKEN_PURPOSE}`;
  }

  // Égalité stricte insensible à la casse (pas de ILike : % et _ y sont des jokers).
  private whereEmail(email: string) {
    return { customerEmail: Raw((alias) => `LOWER(${alias}) = :email`, { email }) };
  }

  /**
   * Toute demande est mise en file, l'adresse étant connue ou non : la réponse et
   * sa durée ne disent rien. L'exécutant décide ensuite s'il y a quelque chose à envoyer.
   */
  async requestExport(email: string): Promise<void> {
    // Compté par destinataire : changer d'adresse IP ne permet pas d'inonder quelqu'un.
    // Au-delà, rien ne part et la réponse reste la même
    if (this.limiter.consume(`gdpr-export:${email}`, RATE_LIMITS.exportRecipient)) return;
    await this.dataSource.transaction((manager) => enqueue(manager, JobType.DATA_EXPORT_LINK, { email }));
  }

  /**
   * Le lien naît à l'envoi : il expire vite, et un jeton ne se stocke pas. Sa date
   * d'émission avance par paliers depuis la demande, pour que deux essais rapprochés
   * composent le même e-mail et ne l'envoient qu'une fois.
   */
  private async sendExportLink(email: string, { id, queuedAt }: JobRun): Promise<void> {
    const known = await this.orderRepository.exists({ where: this.whereEmail(email) })
      || await this.orderRepository.manager.existsBy(EmailEntity, { email: sameEmail(email) });
    if (!known) return;

    const age = Math.max(0, Date.now() - queuedAt.getTime());
    const issuedAt = Math.floor((queuedAt.getTime() + age - (age % EXPORT_LINK_WINDOW_MS)) / 1000);
    const token = await this.jwtService.signAsync(
      { sub: email, purpose: EXPORT_TOKEN_PURPOSE, iat: issuedAt },
      { secret: this.tokenSecret, expiresIn: `${EXPORT_TOKEN_TTL_MINUTES}m` },
    );
    const clientUrl = primaryOrigin(
      this.configService.get<string>('FRONTEND_CLIENT_URL'),
    );
    // Jeton dans le fragment : il n'est ni envoyé au serveur web ni journalisé.
    const exportUrl = `${clientUrl}/politique-de-confidentialite/export#token=${token}`;

    const expiresAt = new Date((issuedAt + EXPORT_TOKEN_TTL_MINUTES * 60) * 1000);
    await this.emailService.sendDataExportLink(
      email, exportUrl, expiresAt, new Date(issuedAt * 1000), emailBrand(this.configService, await this.shopInfo.get()), id,
    );
  }

  async exportByToken(token: string) {
    let payload: { sub?: string; purpose?: string };
    try {
      payload = await this.jwtService.verifyAsync(token, { secret: this.tokenSecret });
    } catch {
      throw new UnauthorizedException('Lien invalide ou expiré');
    }
    if (payload.purpose !== EXPORT_TOKEN_PURPOSE || !payload.sub) {
      throw new UnauthorizedException('Lien invalide ou expiré');
    }
    return this.exportByEmail(payload.sub);
  }

  private async exportByEmail(email: string) {
    const orders = await this.orderRepository.find({
      where: this.whereEmail(email),
      order: { createdAt: 'DESC' },
    });

    const transfers = await this.orderRepository.manager.find(MoneyTransfer, {
      where: { orderId: In(orders.map((order) => order.id)) },
      order: { createdAt: 'ASC' },
    });

    const deliveries = await this.orderRepository.manager.find(Delivery, {
      where: { orderId: In(orders.map((order) => order.id)) },
      order: { createdAt: 'ASC' },
    });

    const payments = await this.orderRepository.manager.find(OrderPayment, {
      where: { orderId: In(orders.map((order) => order.id)) },
      order: { paidAt: 'ASC' },
    });
    const refunds = await this.orderRepository.manager.find(OrderRefund, {
      where: { orderId: In(orders.map((order) => order.id)), voidedAt: IsNull() },
      order: { refundedAt: 'ASC' },
    });
    const messages = await this.orderRepository.manager.find(EmailEntity, {
      where: { email: sameEmail(email) },
      order: { createdAt: 'ASC' },
    });

    return {
      exportedAt: new Date().toISOString(),
      email,
      totalOrders: orders.length,
      contactMessages: messages.map(({ name, phoneNumber, subject, message, createdAt }) => ({
        name, phone: phoneNumber || null, subject, message, createdAt,
      })),
      orders: orders.map((order) => ({
        orderNumber: order.orderNumber,
        status: order.status,
        paymentStatus: order.paymentStatus,
        customer: {
          name: order.customerName,
          email: order.customerEmail,
          phone: order.customerPhone,
        },
        delivery: {
          type: order.deliveryType,
          address: order.deliveryAddress ?? null,
          date: order.deliveryDate,
          time: order.deliveryTime ?? null,
          notes: order.deliveryNotes ?? null,
          zone: order.deliveryZone ?? null,
          receivedBy: deliveries.find((delivery) => delivery.orderId === order.id && delivery.deliveredTo)?.deliveredTo ?? null,
        },
        gift: order.isGift
          ? {
              recipientName: order.recipientName ?? null,
              recipientPhone: order.recipientPhone ?? null,
              cardMessage: order.cardMessage ?? null,
              anonymous: order.cardAnonymous,
            }
          : null,
        amounts: {
          total: order.totalAmount,
          discount: order.discountAmount,
          final: order.finalAmount,
          paid: order.paidAmount,
          refunded: order.refundedAmount,
        },
        items:
          order.items?.map((item) => ({
            type: item.productType,
            name: item.bouquetName,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            subtotal: item.subtotal,
            composition: item.customComposition?.map(({ productName, quantity }) => ({ name: productName, quantity })) ?? null,
          })) ?? [],
        payments: payments
          .filter((payment) => payment.orderId === order.id)
          // `amount` solde la commande, remise comprise : la personne a versé la différence
          .map(({ amount, discountAmount, paymentMethod, paidAt }) => ({
            amount: (cents(amount) - cents(discountAmount)) / 100, discount: discountAmount,
            method: paymentMethod, date: paidAt,
          })),
        refunds: refunds
          .filter((refund) => refund.orderId === order.id)
          .map(({ amount, refundedAt }) => ({ amount, date: refundedAt })),
        // La référence du mandat n'est pas une donnée de la personne et reste à l'admin
        moneyTransfers: transfers
          .filter((transfer) => transfer.orderId === order.id)
          .map(({ service, status, senderName, country, createdAt }) => ({
            service, status, senderName, country: country ?? null, createdAt,
          })),
        notes: order.notes ?? null,
        source: order.orderSource,
        createdAt: order.createdAt,
      })),
    };
  }
}
