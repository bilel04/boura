import { NestFactory } from '@nestjs/core';
import { parseOrigins } from './common/origins';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import { setupApp } from './app.setup';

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

  setupApp(app, allowedOrigins);

  app.enableShutdownHooks();

  const port = configService.get<number>('PORT') ?? 3000;
  await app.listen(port);

  Logger.log(`Backend running on: http://localhost:${port}/api`, 'Bootstrap');
}
void bootstrap();
