import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { REQUIRED_IN_PRODUCTION, validateEnv } from './env.validation';

const complete = {
  ...Object.fromEntries(REQUIRED_IN_PRODUCTION.map((name) => [name, 'x'])),
  NODE_ENV: 'production',
  JWT_SECRET: 'a'.repeat(32),
  INTERNAL_API_SECRET: 'c'.repeat(32),
  TRUST_PROXY_HOPS: '1',
};

describe('Configuration en production', () => {
  it('accepte une configuration complète', () => {
    expect(() => validateEnv(complete)).not.toThrow();
  });

  it('nomme toutes les variables fautives en un seul message', () => {
    const broken = { ...complete, RESEND_API_KEY: '', ADMIN_EMAIL: undefined };
    expect(() => validateEnv(broken)).toThrow(
      /RESEND_API_KEY[\s\S]*ADMIN_EMAIL/,
    );
  });

  it('refuse des secrets courts, sans les afficher', () => {
    const run = () =>
      validateEnv({ ...complete, JWT_SECRET: 'court', INTERNAL_API_SECRET: 'court' });
    expect(run).toThrow(/JWT_SECRET[\s\S]*INTERNAL_API_SECRET/);
    expect(run).not.toThrow(/court\b/);
  });

  it('refuse les secrets d’exemple publiés dans le dépôt', () => {
    const example = readFileSync(
      join(__dirname, '../../../../.env.example'),
      'utf8',
    );
    const published = /^JWT_SECRET=(.+)$/m.exec(example)![1];
    expect(() =>
      validateEnv({ ...complete, JWT_SECRET: published }),
    ).toThrow(/JWT_SECRET : valeur d'exemple/);
  });

  it('refuse le compte des migrations dans l’API, sans l’afficher', () => {
    const run = () => validateEnv({ ...complete, MIGRATION_DATABASE_URL: 'postgresql://m:mdp-secret@db/x' });
    expect(run).toThrow(/MIGRATION_DATABASE_URL/);
    expect(run).not.toThrow(/mdp-secret/);
  });

  it('n’exige pas de clé des jetons de suivi, mais la refuse mal formée', () => {
    expect(() => validateEnv({ ...complete, TRACKING_TOKEN_KEY: '' })).not.toThrow();
    expect(() => validateEnv({ ...complete, TRACKING_TOKEN_KEY: 'ab'.repeat(32) })).not.toThrow();
    expect(() => validateEnv({ ...complete, TRACKING_TOKEN_KEY: 'courte' })).toThrow(/TRACKING_TOKEN_KEY/);
  });

  it('n’accepte le chiffrement qu’avec la clé, et écrit « true »', () => {
    const key = 'ab'.repeat(32);
    expect(() => validateEnv({ ...complete, TRACKING_TOKEN_KEY: key, TRACKING_TOKEN_ENCRYPT: 'true' })).not.toThrow();
    expect(() => validateEnv({ ...complete, TRACKING_TOKEN_ENCRYPT: 'true' })).toThrow(/TRACKING_TOKEN_KEY/);
    expect(() => validateEnv({ ...complete, TRACKING_TOKEN_KEY: key, TRACKING_TOKEN_ENCRYPT: '1' })).toThrow(/TRACKING_TOKEN_ENCRYPT/);
  });

  it('ne demande rien en développement', () => {
    expect(() => validateEnv({ NODE_ENV: 'development' })).not.toThrow();
  });

  it('refuse un NODE_ENV mal écrit, et sur Railway tout sauf production', () => {
    expect(() => validateEnv({ NODE_ENV: 'Production' })).toThrow('NODE_ENV');
    expect(() => validateEnv({ NODE_ENV: 'prod' })).toThrow('NODE_ENV');
    for (const NODE_ENV of [undefined, '', 'development', 'test']) {
      expect(() => validateEnv({ NODE_ENV, RAILWAY_ENVIRONMENT_ID: 'x' })).toThrow('NODE_ENV : production attendu');
    }
    expect(() => validateEnv({})).not.toThrow();
  });
});
