import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Category } from './entities/category.entity';
import { Bouquet } from '../bouquets/entities/bouquet.entity';
import { CategoriesService } from './categories.service';
import {
  CategoriesPublicController,
  CategoriesAdminController,
} from './categories.controller';
import { RedisModule } from 'src/redis/redis.module';

@Module({
  imports: [TypeOrmModule.forFeature([Category, Bouquet]), RedisModule],
  controllers: [CategoriesPublicController, CategoriesAdminController],
  providers: [CategoriesService],
  exports: [TypeOrmModule, CategoriesService],
})
export class CategoriesModule {}