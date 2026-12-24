import { ClassSerializerInterceptor, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AdminCorsIoAdapter } from './common/adapters/admin-cors-io.adapter';
import { GlobalExceptionFilter } from './common/global-exception.filter';
import { setQueryParser } from './common/query-parser';
import { TRACKING_TOKEN_HEADER } from './common/tracking-token';

/** Tout ce qui façonne les requêtes et les réponses : partagé avec le test du contrat. */
export function setupApp(app: NestExpressApplication, allowedOrigins: string[]): void {
  // Nombre exact de proxys devant l'API, jamais `true` : sans cela un visiteur
  // choisirait son adresse dans X-Forwarded-For
  const proxyHops = Number(app.get(ConfigService).get('TRUST_PROXY_HOPS') ?? 0);
  if (proxyHops > 0) app.set('trust proxy', proxyHops);

  setQueryParser(app);

  app.useWebSocketAdapter(new AdminCorsIoAdapter(app, allowedOrigins));

  app.use(helmet());

  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', TRACKING_TOKEN_HEADER],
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
}
