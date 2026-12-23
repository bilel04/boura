import { NestFactory, Reflector } from '@nestjs/core';
import { parseOrigins } from './common/origins';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ClassSerializerInterceptor, Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { GlobalExceptionFilter } from './common/global-exception.filter';
import { AdminCorsIoAdapter } from './common/adapters/admin-cors-io.adapter';
import { setQueryParser } from './common/query-parser';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });
  app.useLogger(new Logger('Bootstrap'));

  const configService = app.get(ConfigService);

  const allowedOrigins = [
    ...parseOrigins(configService.get('FRONTEND_ADMIN_URL')),
    ...parseOrigins(configService.get('FRONTEND_CLIENT_URL')),
  ];

  // Nombre exact de proxys devant l'API, jamais `true` : sans cela un visiteur
  // choisirait son adresse dans X-Forwarded-For
  const proxyHops = Number(configService.get('TRUST_PROXY_HOPS') ?? 0);
  if (proxyHops > 0) app.set('trust proxy', proxyHops);

  setQueryParser(app);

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
