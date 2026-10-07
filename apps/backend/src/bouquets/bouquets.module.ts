import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Bouquet } from './entities/bouquet.entity';
import { BouquetComposition } from './entities/bouquet-composition.entity';
import { Product } from '../products/entities/product.entity';
import { Category } from '../categories/entities/category.entity';
import { Color } from '../colors/entities/color.entity';
import { SettingsModule } from '../settings/settings.module';
import { BouquetsService } from './bouquets.service';
import {
  BouquetsPublicController,
  BouquetsAdminController,
} from './bouquets.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([Bouquet, BouquetComposition, Product, Category, Color]),
    SettingsModule,
  ],
  controllers: [BouquetsPublicController, BouquetsAdminController],
  providers: [BouquetsService],
  exports: [TypeOrmModule, BouquetsService],
})
export class BouquetsModule {}