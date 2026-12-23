import {
  Body,
  Controller,
  Get,
  INestApplication,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthController } from '../../auth/auth.controller';
import { AuthService } from '../../auth/auth.service';
import { LoginThrottleService } from '../../auth/login-throttle.service';
import { RateLimit } from './rate-limit';
import { RateLimitGuard } from './rate-limit.guard';
import { RateLimiterService } from './rate-limiter.service';

const SECRET = 'un-secret-partage-de-test';

@Controller('probe')
class ProbeController {
  @Post('contact')
  @RateLimit('contact')
  contact(@Body() _body: unknown) {
    return {};
  }

  @Get()
  general() {
    return {};
  }
}

describe('Limite de débit', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());
  const login = (email: string, password: string) =>
    http().post('/auth/login').send({ email, password });

  beforeEach(async () => {
    const auth = {
      login: async ({ password }: { password: string }) => {
        if (password !== 'bon') throw new UnauthorizedException();
        return { user: { id: 'u1' } };
      },
      openSession: async () => 'identifiant',
    };
    const module = await Test.createTestingModule({
      controllers: [AuthController, ProbeController],
      providers: [
        RateLimiterService,
        LoginThrottleService,
        { provide: AuthService, useValue: auth },
        {
          provide: ConfigService,
          useValue: new ConfigService({ INTERNAL_API_SECRET: SECRET }),
        },
        { provide: APP_GUARD, useClass: RateLimitGuard },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.listen(0);
  });

  afterEach(async () => {
    await app.close();
  });

  it('bloque le sixième mot de passe faux, sans bloquer un autre compte', async () => {
    for (let i = 0; i < 5; i++) await login('a@x.tn', 'faux').expect(401);
    const blocked = await login('A@x.tn', 'faux').expect(429);
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
    await login('b@x.tn', 'bon').expect(200);
  });

  it('ne compte pas les connexions réussies', async () => {
    for (let i = 0; i < 25; i++) await login('a@x.tn', 'bon').expect(200);
  });

  it('retient cinq essais simultanés au plus', async () => {
    const results = await Promise.all(
      Array.from({ length: 20 }, () => login('a@x.tn', 'faux')),
    );
    expect(results.filter((r) => r.status === 401)).toHaveLength(5);
  });

  const contact = (headers: Record<string, string> = {}) =>
    http().post('/probe/contact').set(headers).send({});

  it('ignore les adresses forgées sans le secret', async () => {
    for (let i = 0; i < 5; i++) {
      await contact({ 'x-client-ip': `10.0.0.${i}` }).expect(201);
    }
    await contact({ 'x-client-ip': '10.0.0.99' }).expect(429);
    await contact({ 'x-forwarded-for': '10.0.0.98' }).expect(429);
    await contact({
      'x-internal-secret': 'faux',
      'x-client-ip': '10.0.0.97',
    }).expect(429);
  });

  it('compte par visiteur quand le serveur Next.js présente le secret', async () => {
    const from = (ip: string) =>
      contact({ 'x-internal-secret': SECRET, 'x-client-ip': ip });
    for (let i = 0; i < 5; i++) await from('10.0.0.1').expect(201);
    await from('10.0.0.1').expect(429);
    await from('10.0.0.2').expect(201);
  });

  it('dispense le serveur Next.js de la limite générale seulement', async () => {
    const limiter = app.get(RateLimiterService);
    const spy = jest.spyOn(limiter, 'consume');
    await http().get('/probe').set('x-internal-secret', SECRET).expect(200);
    expect(spy).not.toHaveBeenCalled();
    await http().get('/probe').expect(200);
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
