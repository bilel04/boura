import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DeliveryZone } from 'src/delivery-zones/entities/delivery-zone.entity';
import { Order } from './entities/order.entity';
import {
  OrdersAdminController,
  OrdersPublicController,
} from './orders.controller';
import { OrderEntryService } from './order-entry.service';
import { OrdersService } from './orders.service';
import { DeliveryZonesModule } from 'src/delivery-zones/delivery-zones.module';
import { ProductsModule } from 'src/products/products.module';
import { EmailsModule } from 'src/email/email.module';
import { JobsModule } from 'src/jobs/jobs.module';
import { NotificationsModule } from 'src/notifications/notifications.module';
import { PaymentsModule } from '../payments/payments.module';
import { StockModule } from '../stock/stock.module';
import { OrderConfirmationJob } from './order-confirmation.job';

@Module({
  imports: [
    TypeOrmModule.forFeature([Order, DeliveryZone]),
    DeliveryZonesModule,
    ProductsModule,
    EmailsModule,
    JobsModule,
    NotificationsModule,
    StockModule,
    PaymentsModule,
  ],
  controllers: [OrdersPublicController, OrdersAdminController],
  providers: [OrdersService, OrderEntryService, OrderConfirmationJob],
  exports: [TypeOrmModule, OrdersService],
})
export class OrdersModule {}
