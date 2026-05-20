import { NestFactory, Reflector } from '@nestjs/core';
import { ClassSerializerInterceptor, Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { GlobalExceptionFilter } from './common/global-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const logger = new Logger('Bootstrap');
  app.useLogger(logger);

  const configService = app.get(ConfigService);

  app.use(helmet());

  app.enableCors({
    origin: [
      process.env.FRONTEND_CLIENT_URL,
      process.env.FRONTEND_ADMIN_URL,
      "http://192.168.1.20:3001"
    ].filter((url) => url !== undefined),
    credentials: true,
  });

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // API prefix
  app.setGlobalPrefix('api');

  app.useGlobalFilters(new GlobalExceptionFilter());

  // Exclude @Exclude() fields (e.g. passwordHash) from all responses
  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));

  const port = configService.get<number>('PORT') || 3000;
  await app.listen(port);

  logger.log(`Backend running on: http://localhost:${port}/api`);
}
bootstrap();
