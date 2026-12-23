import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { REQUIRED_IN_PRODUCTION, validateEnv } from './env.validation';

const complete = {
  ...Object.fromEntries(REQUIRED_IN_PRODUCTION.map((name) => [name, 'x'])),
  NODE_ENV: 'production',
  JWT_SECRET: 'a'.repeat(32),
  REFRESH_TOKEN_SECRET: 'b'.repeat(32),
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

  it('refuse des secrets courts ou identiques, sans les afficher', () => {
    const run = () =>
      validateEnv({
        ...complete,
        JWT_SECRET: 'court',
        REFRESH_TOKEN_SECRET: 'court',
      });
    expect(run).toThrow(/JWT_SECRET[\s\S]*REFRESH_TOKEN_SECRET/);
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

  it('ne demande rien en développement', () => {
    expect(() => validateEnv({ NODE_ENV: 'development' })).not.toThrow();
  });
});
