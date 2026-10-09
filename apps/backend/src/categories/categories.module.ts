import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Category } from './entities/category.entity';
import { Bouquet } from '../bouquets/entities/bouquet.entity';
import { CategoriesService } from './categories.service';
import {
  CategoriesPublicController,
  CategoriesAdminController,
} from './categories.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Category, Bouquet])],
  controllers: [CategoriesPublicController, CategoriesAdminController],
  providers: [CategoriesService],
  exports: [TypeOrmModule, CategoriesService],
})
export class CategoriesModule {}