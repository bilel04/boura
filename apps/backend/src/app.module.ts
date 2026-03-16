import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { CategoriesModule } from './categories/categories.module';
import { dataSourceOptions } from './typeorm.config';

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
export class AppModule {}
