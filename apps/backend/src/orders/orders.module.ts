import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DeliveryZone } from 'src/delivery-zones/entities/delivery-zone.entity';
import { RedisModule } from 'src/redis/redis.module';
import { Order } from './entities/order.entity';
import {
  OrdersAdminController,
  OrdersPublicController,
} from './orders.controller';
import { OrdersService } from './orders.service';
import { DeliveryZonesModule } from 'src/delivery-zones/delivery-zones.module';
import { OrderPayment } from './entities/order-payment.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Order, DeliveryZone, OrderPayment]),
    RedisModule,
    DeliveryZonesModule,
  ],
  controllers: [OrdersPublicController, OrdersAdminController],
  providers: [OrdersService],
  exports: [TypeOrmModule, OrdersService],
})
export class OrdersModule {}
