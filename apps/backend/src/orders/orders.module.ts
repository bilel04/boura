import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DeliveryZone } from 'src/delivery-zones/entities/delivery-zone.entity';
import { Order } from './entities/order.entity';
import {
  OrdersAdminController,
  OrdersPublicController,
} from './orders.controller';
import { OrderEntryService } from './order-entry.service';
import { OrderLifecycleService } from './order-lifecycle.service';
import { OrderQueriesService } from './order-queries.service';
import { DeliveryZonesModule } from 'src/delivery-zones/delivery-zones.module';
import { ProductsModule } from 'src/products/products.module';
import { EmailsModule } from 'src/email/email.module';
import { JobsModule } from 'src/jobs/jobs.module';
import { NotificationsModule } from 'src/notifications/notifications.module';
import { PaymentsModule } from '../payments/payments.module';
import { StockModule } from '../stock/stock.module';
import { SlotsModule } from '../slots/slots.module';
import { OrderConfirmationJob } from './order-confirmation.job';
import { OrderRetentionService } from './order-retention.service';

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
    SlotsModule,
  ],
  controllers: [OrdersPublicController, OrdersAdminController],
  providers: [OrderEntryService, OrderLifecycleService, OrderQueriesService, OrderConfirmationJob, OrderRetentionService],
  exports: [TypeOrmModule],
})
export class OrdersModule {}
