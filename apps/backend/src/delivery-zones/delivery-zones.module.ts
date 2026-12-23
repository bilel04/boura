import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DeliveryZonesService } from './delivery-zones.service';
import { DeliveryZonesAdminController, DeliveryZonesController } from './delivery-zones.controller';
import { DeliveryZone } from './entities/delivery-zone.entity';

@Module({
  imports: [TypeOrmModule.forFeature([DeliveryZone])],
  controllers: [DeliveryZonesController, DeliveryZonesAdminController],
  providers: [DeliveryZonesService],
  exports: [DeliveryZonesService], 
})
export class DeliveryZonesModule {}