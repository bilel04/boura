import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EmailService } from '../email/email.service';
import { JobRegistry } from '../jobs/job-registry';
import { JobType } from '../jobs/job.types';
import { Order, OrderStatus } from './entities/order.entity';
import { orderReceivedPayload } from './order-received';
import { ShopInfoService } from '../shop-info/shop-info.service';

/** E-mail de confirmation d'une commande en ligne, composé à partir de la commande enregistrée. */
@Injectable()
export class OrderConfirmationJob implements OnModuleInit {
  constructor(
    @InjectRepository(Order)
    private readonly ordersRepository: Repository<Order>,
    private readonly emailService: EmailService,
    private readonly configService: ConfigService,
    private readonly jobRegistry: JobRegistry,
    private readonly shopInfo: ShopInfoService,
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
    if (!order?.customerEmail || order.status === OrderStatus.CANCELLED || order.status === OrderStatus.DELIVERED) return;

    await this.emailService.sendOrderConfirmation(orderReceivedPayload(order, {
      config: this.configService, shopInfo: await this.shopInfo.get(),
    }), jobId);  }
}
