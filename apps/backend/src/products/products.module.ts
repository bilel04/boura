import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Product } from './entities/product.entity';
import {
  ProductsAdminController,
} from './products.controller';
import { ProductsService } from './products.service';
import { StockModule } from '../stock/stock.module';
import { StockMovement } from './entities/stock-movements/stock-movements.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Product, StockMovement]), StockModule],
  controllers: [ ProductsAdminController],
  providers: [ProductsService],
  exports: [TypeOrmModule, ProductsService],
})
export class ProductsModule {}
