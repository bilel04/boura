import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrderPayment } from '../orders/entities/order-payment.entity';
import { Order } from '../orders/entities/order.entity';
import { OrderPaymentsController } from './order-payment.controller';
import { OrderPaymentsService } from './order-payment.service';

@Module({
  imports: [TypeOrmModule.forFeature([OrderPayment, Order])],
  controllers: [OrderPaymentsController],
  providers: [OrderPaymentsService],
  exports: [OrderPaymentsService],
})
export class OrderPaymentsModule {}
