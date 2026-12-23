import { Injectable, UnauthorizedException } from '@nestjs/common';
import { primaryOrigin } from '../common/origins';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Raw, Repository } from 'typeorm';
import { EmailService } from '../email/email.service';
import { Order } from '../orders/entities/order.entity';

const EXPORT_TOKEN_PURPOSE = 'gdpr-export';
const EXPORT_TOKEN_TTL_MINUTES = 30;

@Injectable()
export class GdprService {
  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
  ) {}

  // Secret dérivé : un jeton d'export ne peut pas servir de jeton d'accès, et inversement.
  private get tokenSecret(): string {
    return `${this.configService.getOrThrow<string>('JWT_SECRET')}:${EXPORT_TOKEN_PURPOSE}`;
  }

  // Égalité stricte insensible à la casse (pas de ILike : % et _ y sont des jokers).
  private whereEmail(email: string) {
    return { customerEmail: Raw((alias) => `LOWER(${alias}) = :email`, { email }) };
  }

  async requestExport(email: string): Promise<void> {
    const hasOrders = await this.orderRepository.exists({ where: this.whereEmail(email) });
    if (!hasOrders) return;

    const token = await this.jwtService.signAsync(
      { sub: email, purpose: EXPORT_TOKEN_PURPOSE },
      { secret: this.tokenSecret, expiresIn: `${EXPORT_TOKEN_TTL_MINUTES}m` },
    );
    const clientUrl = primaryOrigin(
      this.configService.get<string>('FRONTEND_CLIENT_URL'),
    );
    // Jeton dans le fragment : il n'est ni envoyé au serveur web ni journalisé.
    const exportUrl = `${clientUrl}/politique-de-confidentialite/export#token=${token}`;

    // Non attendu : le temps de réponse ne doit pas révéler si l'adresse est connue.
    void this.emailService.sendDataExportLink(email, exportUrl, EXPORT_TOKEN_TTL_MINUTES);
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

    return {
      exportedAt: new Date().toISOString(),
      email,
      totalOrders: orders.length,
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
        },
        amounts: {
          total: Number(order.totalAmount),
          discount: Number(order.discountAmount),
          final: Number(order.finalAmount),
          paid: Number(order.paidAmount),
        },
        items:
          order.items?.map((item) => ({
            type: item.productType,
            name: item.bouquetName,
            quantity: item.quantity,
            unitPrice: Number(item.unitPrice),
            subtotal: Number(item.subtotal),
          })) ?? [],
        notes: order.notes ?? null,
        source: order.orderSource,
        createdAt: order.createdAt,
      })),
    };
  }
}
