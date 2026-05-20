import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RedisModule } from 'src/redis/redis.module';
import { Product } from './entities/product.entity';
import {
  ProductsAdminController,
  ProductsPublicController,
} from './products.controller';
import { ProductsService } from './products.service';
import { StockMovement } from './entities/stock-movements/stock-movements.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Product, StockMovement]), RedisModule],
  controllers: [ProductsPublicController, ProductsAdminController],
  providers: [ProductsService],
  exports: [TypeOrmModule, ProductsService],
})
export class ProductsModule {}
