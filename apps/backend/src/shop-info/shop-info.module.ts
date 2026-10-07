import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Setting } from '../settings/entities/setting.entity';
import { ShopInfoAdminController, ShopInfoPublicController } from './shop-info.controller';
import { ShopInfoService } from './shop-info.service';

@Module({
  imports: [TypeOrmModule.forFeature([Setting])],
  controllers: [ShopInfoPublicController, ShopInfoAdminController],
  providers: [ShopInfoService],
  exports: [ShopInfoService],
})
export class ShopInfoModule {}
