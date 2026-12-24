import { ServiceUnavailableException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { HealthController } from './health.controller';

const controller = (query: () => Promise<unknown>) =>
  new HealthController({ query } as unknown as DataSource);

describe('GET /health', () => {
  it('répond ok quand la base répond', async () => {
    await expect(controller(async () => []).check()).resolves.toEqual({
      status: 'ok',
    });
  });

  it('répond 503 quand la base est injoignable', async () => {
    const broken = controller(async () => {
      throw new Error('connexion refusée');
    });
    await expect(broken.check()).rejects.toThrow(ServiceUnavailableException);
  });
});
