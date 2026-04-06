import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Order } from './entities/order.entity';
import { OrderItem } from './entities/order-item.entity';
import { Product } from '../products/entities/product.entity';
import { Bouquet } from '../bouquets/entities/bouquet.entity';
import { OrdersService } from './orders.service';
import {
  OrdersPublicController,
  OrdersAdminController,
} from './orders.controller';
import { RedisModule } from 'src/redis/redis.module';

@Module({
  imports: [TypeOrmModule.forFeature([Order, OrderItem, Product, Bouquet]), RedisModule],
  controllers: [OrdersPublicController, OrdersAdminController],
  providers: [OrdersService],
  exports: [TypeOrmModule, OrdersService],
})
export class OrdersModule {}
