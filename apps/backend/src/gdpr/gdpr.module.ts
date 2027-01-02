import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmailsModule } from '../email/email.module';
import { JobsModule } from '../jobs/jobs.module';
import { Order } from '../orders/entities/order.entity';
import { GdprController } from './gdpr.controller';
import { GdprService } from './gdpr.service';
import { ShopInfoModule } from '../shop-info/shop-info.module';

@Module({
  imports: [TypeOrmModule.forFeature([Order]), JwtModule.register({}), EmailsModule, JobsModule, ShopInfoModule],
  controllers: [GdprController],
  providers: [GdprService],
})
export class GdprModule {}
