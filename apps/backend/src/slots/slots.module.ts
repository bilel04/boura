import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SettingsModule } from '../settings/settings.module';
import { ClosedDate } from './entities/closed-date.entity';
import { DeliverySlot } from './entities/delivery-slot.entity';
import { SlotDay } from './entities/slot-day.entity';
import { SlotsAdminController, SlotsPublicController } from './slots.controller';
import { SlotsService } from './slots.service';

@Module({
  imports: [TypeOrmModule.forFeature([ClosedDate, DeliverySlot, SlotDay]), SettingsModule],
  controllers: [SlotsPublicController, SlotsAdminController],
  providers: [SlotsService],
  exports: [SlotsService],
})
export class SlotsModule {}
