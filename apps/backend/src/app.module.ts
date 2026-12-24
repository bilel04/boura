import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HealthController } from './health/health.controller';
import { validateEnv } from './config/env.validation';
import { AuthModule } from './auth/auth.module';
import { SessionsModule } from './auth/sessions.module';
import { BouquetsModule } from './bouquets/bouquets.module';
import { CategoriesModule } from './categories/categories.module';
import { ColorsModule } from './colors/colors.module';
import { HttpLoggerMiddleware } from './common/http-logger.middleware';
import { DashboardModule } from './dashboard/dashboard.module';
import { DeliveryZonesModule } from './delivery-zones/delivery-zones.module';
import { MediaModule } from './media/media.module';
import { NotificationsModule } from './notifications/notifications.module';
import { OrdersModule } from './orders/orders.module';
import { ProductsModule } from './products/products.module';
import { dataSourceOptions } from './typeorm.config';
import { PaymentsModule } from './payments/payments.module';
import { EmailsModule } from './email/email.module';
import { JobsModule } from './jobs/jobs.module';
import { GdprModule } from './gdpr/gdpr.module';
import { SettingsModule } from './settings/settings.module';
import { ShopInfoModule } from './shop-info/shop-info.module';
import { SlotsModule } from './slots/slots.module';
import { DeliveriesModule } from './deliveries/deliveries.module';
import { APP_GUARD } from '@nestjs/core';
import { RateLimitGuard } from './common/rate-limit/rate-limit.guard';
import { RateLimitModule } from './common/rate-limit/rate-limit.module';
import { SessionGuard } from './auth/guards/session.guard';
import { RolesGuard } from './auth/guards/roles.guard';

@Module({
  imports: [
    // Configuration globale
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
      envFilePath: '../../.env', // Pointe vers racine monorepo
    }),
    RateLimitModule,
    // TypeORM avec config externalisée
    TypeOrmModule.forRoot({
      ...dataSourceOptions,
      autoLoadEntities: true, // Important pour auto-découverte
    }),
    AuthModule,
    SessionsModule,
    CategoriesModule,
    ColorsModule,
    ProductsModule,
    BouquetsModule,
    OrdersModule,
    MediaModule,
    DeliveryZonesModule,
    DashboardModule,
    NotificationsModule,
    PaymentsModule,
    EmailsModule,
    JobsModule,
    GdprModule,
    SettingsModule,
    ShopInfoModule,
    SlotsModule,
    DeliveriesModule,

    // Modules métier (à ajouter au fur et à mesure)
    // UsersModule,
    // ProductsModule,
    // BouquetsModule,
    // OrdersModule,
    // MediaModule,
    // NotificationsModule,
  ],
  controllers: [HealthController],
  providers: [
    // L'ordre compte : débit (avant même l'authentification), authentification, rôle
    { provide: APP_GUARD, useClass: RateLimitGuard },
    { provide: APP_GUARD, useClass: SessionGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(HttpLoggerMiddleware).forRoutes('{*path}');
  }
}
