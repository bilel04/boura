import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrderPayment } from '../orders/entities/order-payment.entity';
import { OrderRefund } from '../orders/entities/order-refund.entity';
import { Order } from '../orders/entities/order.entity';
import { Setting } from '../settings/entities/setting.entity';
import { MoneyTransfer } from './entities/money-transfer.entity';
import { PaymentDetailsController, PaymentOptionsController } from './payment-details.controller';
import { PaymentDetailsService } from './payment-details.service';
import { CashJournalService } from './cash-journal.service';
import { OrderPaymentsController, OrderRefundsController } from './payments.controller';
import { NotificationsModule } from '../notifications/notifications.module';
import { SettingsModule } from '../settings/settings.module';
import { OrderPaymentLinkController, OrderTransfersController } from './transfers.controller';
import { TransfersService } from './transfers.service';
import { PaymentsService } from './payments.service';

@Module({
  imports: [NotificationsModule, SettingsModule, TypeOrmModule.forFeature([OrderPayment, OrderRefund, Order, MoneyTransfer, Setting])],
  controllers: [OrderPaymentsController, OrderRefundsController, PaymentOptionsController, PaymentDetailsController, OrderPaymentLinkController, OrderTransfersController],
  providers: [PaymentsService, CashJournalService, PaymentDetailsService, TransfersService],
  exports: [PaymentsService, CashJournalService, PaymentDetailsService],
})
export class PaymentsModule {}
