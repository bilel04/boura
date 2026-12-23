import { NestFactory, Reflector } from '@nestjs/core';
import { ClassSerializerInterceptor, Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { GlobalExceptionFilter } from './common/global-exception.filter';
import { AdminCorsIoAdapter } from './common/adapters/admin-cors-io.adapter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(new Logger('Bootstrap'));

  const configService = app.get(ConfigService);

  const parseOrigins = (value: string | undefined) =>
    (value ?? '').split(',').map((o) => o.trim()).filter(Boolean);

  const allowedOrigins = [
    ...parseOrigins(configService.get('FRONTEND_ADMIN_URL')),
    ...parseOrigins(configService.get('FRONTEND_CLIENT_URL')),
  ];

  app.useWebSocketAdapter(new AdminCorsIoAdapter(app, allowedOrigins));

  app.use(helmet());

  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.useGlobalFilters(new GlobalExceptionFilter());

  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));

  app.enableShutdownHooks();

  const port = configService.get<number>('PORT') ?? 3000;
  await app.listen(port);

  Logger.log(`Backend running on: http://localhost:${port}/api`, 'Bootstrap');
}
void bootstrap();
