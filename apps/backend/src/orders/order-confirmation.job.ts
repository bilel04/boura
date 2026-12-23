import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { primaryOrigin } from '../common/origins';
import { EmailService } from '../email/email.service';
import { JobRegistry } from '../jobs/job-registry';
import { JobType } from '../jobs/job.types';
import { Order } from './entities/order.entity';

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
      run: ({ orderId }, jobId) => this.send(orderId, jobId),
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
    if (!order) return;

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
        totalAmount: order.totalAmount,
        deliveryPrice: order.deliveryPrice,
        finalAmount: order.finalAmount,
        deliveryType: order.deliveryType,
        deliveryAddress: order.deliveryAddress,
        deliveryDate: order.deliveryDate,
        deliveryTime: order.deliveryTime,
        secureUrl: `${clientUrl}/order-confirmation/${order.orderNumber}?token=${order.verificationToken}`,
      },
      jobId,
    );
  }
}
