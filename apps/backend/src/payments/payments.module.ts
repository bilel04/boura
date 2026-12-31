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
import { EmailSenderModule } from '../email/email-sender.module';
import { JobsModule } from '../jobs/jobs.module';
import { ShopInfoModule } from '../shop-info/shop-info.module';
import { SessionsModule } from '../auth/sessions.module';
import { PaymentDetailsAlertJob } from './payment-details-alert.job';
import { OrderPaymentLinkController, OrderTransfersController } from './transfers.controller';
import { TransfersService } from './transfers.service';
import { PaymentsService } from './payments.service';
import { CashHandover } from './entities/cash-handover.entity';
import { HandoversController } from './handovers.controller';
import { HandoversService } from './handovers.service';

@Module({
  imports: [NotificationsModule, SettingsModule, JobsModule, EmailSenderModule, ShopInfoModule, SessionsModule, TypeOrmModule.forFeature([OrderPayment, OrderRefund, Order, MoneyTransfer, Setting, CashHandover])],
  controllers: [OrderPaymentsController, OrderRefundsController, PaymentOptionsController, PaymentDetailsController, OrderPaymentLinkController, OrderTransfersController, HandoversController],
  providers: [PaymentsService, CashJournalService, PaymentDetailsService, TransfersService, HandoversService, PaymentDetailsAlertJob],
  exports: [PaymentsService, CashJournalService, PaymentDetailsService],
})
export class PaymentsModule {}
