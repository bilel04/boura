import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationsModule } from '../notifications/notifications.module';
import { PaymentsModule } from '../payments/payments.module';
import { CourierService } from './courier.service';
import { CourierController, ToursController } from './deliveries.controller';
import { Delivery } from './entities/delivery.entity';
import { ToursService } from './tours.service';

@Module({
  imports: [TypeOrmModule.forFeature([Delivery]), NotificationsModule, PaymentsModule],
  controllers: [ToursController, CourierController],
  providers: [CourierService, ToursService],
})
export class DeliveriesModule {}
