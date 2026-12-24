import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { primaryOrigin } from '../common/origins';
import { EmailService } from '../email/email.service';
import { JobRegistry } from '../jobs/job-registry';
import { JobType } from '../jobs/job.types';
import { Order, OrderStatus } from './entities/order.entity';

/** E-mail de confirmation d'une commande en ligne, composé à partir de la commande enregistrée. */
@Injectable()
export class OrderConfirmationJob implements OnModuleInit {
  constructor(
    @InjectRepository(Order)
    private readonly ordersRepository: Repository<Order>,
    private readonly emailService: EmailService,
    private readonly configService: ConfigService,
    private readonly jobRegistry: JobRegistry,
  ) {}

  onModuleInit(): void {
    this.jobRegistry.register(JobType.ORDER_CONFIRMATION, {
      run: ({ orderId }, { id }) => this.send(orderId, id),
      describe: async ({ orderId }) => {
        const order = await this.ordersRepository.findOne({ where: { id: orderId } });
        return order
          ? `Confirmation de commande ${order.orderNumber} · ${order.customerEmail}`
          : 'Confirmation de commande';
      },
    });
  }

  private async send(orderId: string, jobId: string): Promise<void> {
    const order = await this.ordersRepository.findOne({ where: { id: orderId }, relations: ['items'] });
    // Annulée avant l'envoi : annoncer une confirmation serait faux
    if (!order || order.status === OrderStatus.CANCELLED) return;

    // Remises de commande et de paiement : ce qui sépare les lignes du total
    const discountCents = Math.round((order.totalAmount - order.finalAmount) * 100);

    const clientUrl = primaryOrigin(this.configService.get<string>('FRONTEND_CLIENT_URL'));
    await this.emailService.sendOrderConfirmation(
      {
        customerEmail: order.customerEmail,
        customerName: order.customerName,
        orderNumber: order.orderNumber,
        items: order.items.map((item) => ({
          bouquetName: item.bouquetName,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          subtotal: item.subtotal,
        })),
        itemsAmount: Math.round((order.totalAmount - order.deliveryPrice) * 100) / 100,
        deliveryPrice: order.deliveryPrice,
        discountAmount: Math.max(0, discountCents) / 100,
        finalAmount: order.finalAmount,
        deliveryType: order.deliveryType,
        deliveryAddress: order.deliveryAddress,
        deliveryDate: order.deliveryDate,
        deliveryTime: order.slotStart && order.slotEnd
          ? `${order.slotStart}–${order.slotEnd}`
          : order.deliveryTime,
        secureUrl: `${clientUrl}/order-confirmation/${order.orderNumber}#token=${order.verificationToken}`,
      },
      jobId,
    );
  }
}
