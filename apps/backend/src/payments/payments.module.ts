import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrderPayment } from '../orders/entities/order-payment.entity';
import { Order } from '../orders/entities/order.entity';
import { CashJournalService } from './cash-journal.service';
import { OrderPaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

@Module({
  imports: [TypeOrmModule.forFeature([OrderPayment, Order])],
  controllers: [OrderPaymentsController],
  providers: [PaymentsService, CashJournalService],
  exports: [PaymentsService, CashJournalService],
})
export class PaymentsModule {}
