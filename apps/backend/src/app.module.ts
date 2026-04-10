import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { HttpLoggerMiddleware } from './common/http-logger.middleware';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { BouquetsModule } from './bouquets/bouquets.module';
import { CategoriesModule } from './categories/categories.module';
import { OrdersModule } from './orders/orders.module';
import { ProductsModule } from './products/products.module';
import { dataSourceOptions } from './typeorm.config';
import { MediaModule } from './media/media.module';
import { RedisModule } from './redis/redis.module';
import { DeliveryZonesModule } from './delivery-zones/delivery-zones.module';
import { DashboardModule } from './dashboard/dashboard.module';

@Module({
  imports: [
    // Configuration globale
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '../../.env', // Pointe vers racine monorepo
    }),

    // TypeORM avec config externalisée
    TypeOrmModule.forRoot({
      ...dataSourceOptions,
      autoLoadEntities: true, // Important pour auto-découverte
    }),
    AuthModule,
    CategoriesModule,
    ProductsModule,
    BouquetsModule,
    OrdersModule,
    MediaModule,
    RedisModule,
    DeliveryZonesModule,
    DashboardModule,

    // Modules métier (à ajouter au fur et à mesure)
    // UsersModule,
    // ProductsModule,
    // BouquetsModule,
    // OrdersModule,
    // MediaModule,
    // NotificationsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(HttpLoggerMiddleware).forRoutes('*');
  }
}
