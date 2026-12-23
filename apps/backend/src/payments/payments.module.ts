import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrderPayment } from '../orders/entities/order-payment.entity';
import { OrderRefund } from '../orders/entities/order-refund.entity';
import { Order } from '../orders/entities/order.entity';
import { CashJournalService } from './cash-journal.service';
import { OrderPaymentsController, OrderRefundsController } from './payments.controller';
import { PaymentsService } from './payments.service';

@Module({
  imports: [TypeOrmModule.forFeature([OrderPayment, OrderRefund, Order])],
  controllers: [OrderPaymentsController, OrderRefundsController],
  providers: [PaymentsService, CashJournalService],
  exports: [PaymentsService, CashJournalService],
})
export class PaymentsModule {}
