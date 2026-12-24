import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rootCertificates, TLSSocket } from 'node:tls';
import { DataSource } from 'typeorm';
import { databaseSsl } from './database-ssl';

const URL_WITH_PASSWORD = 'postgresql://api:secret-a-ne-pas-citer@db.example.test:5432/boura';
const production = { NODE_ENV: 'production', DB_SSL: 'true', DATABASE_URL: URL_WITH_PASSWORD };

describe('SSL de la base : configuration', () => {
  it('vérifie le certificat et fait confiance à la racine Supabase livrée avec l’API', () => {
    const ssl = databaseSsl(production);
    expect(ssl).toMatchObject({ rejectUnauthorized: true });
    const ca = (ssl as { ca: string[] }).ca;
    expect(ca).toHaveLength(rootCertificates.length + 1);
    expect(ca.at(-1)).toContain('BEGIN CERTIFICATE');
  });

  it('accepte une autre autorité, écrite sur une ligne dans une variable', () => {
    const ssl = databaseSsl({ ...production, DB_SSL_CA: '-----BEGIN CERTIFICATE-----\\nAAAA' });
    expect(ssl).toEqual({ rejectUnauthorized: true, ca: '-----BEGIN CERTIFICATE-----\nAAAA' });
  });

  it.each([undefined, '', 'false', 'TRUE', '1'])('refuse de démarrer en production avec DB_SSL=%p', (value) => {
    expect(() => databaseSsl({ ...production, DB_SSL: value })).toThrow(/DB_SSL/);
  });

  it.each(['sslmode=no-verify', 'sslmode=disable', 'sslmode=require', 'ssl=0', 'sslrootcert=/x', 'SSLMode=disable'])(
    'refuse %s dans l’URL, sans citer le mot de passe',
    (parameter) => {
      const run = () => databaseSsl({ ...production, DATABASE_URL: `${URL_WITH_PASSWORD}?${parameter}` });
      expect(run).toThrow(/DATABASE_URL : retirer ssl/);
      expect(run).not.toThrow(/secret-a-ne-pas-citer/);
    },
  );

  it('laisse passer les autres paramètres d’URL', () => {
    expect(() => databaseSsl({ ...production, DATABASE_URL: `${URL_WITH_PASSWORD}?application_name=api` })).not.toThrow();
  });

  it.each(['10.0.0.5:5432/boura', '[::1]:5432/boura', 'db.example.test/boura?host=10.0.0.5'])(
    'refuse une adresse IP (%s), dont le nom ne serait pas vérifié',
    (address) => {
      const run = () => databaseSsl({ ...production, DATABASE_URL: `postgresql://api:secret-a-ne-pas-citer@${address}` });
      expect(run).toThrow(/pas une adresse IP/);
      expect(run).not.toThrow(/secret-a-ne-pas-citer/);
    },
  );

  it('refuse une URL illisible sans la recopier', () => {
    const run = () => databaseSsl({ ...production, DATABASE_URL: 'postgresql://api:secret-a-ne-pas-citer@[' });
    expect(run).toThrow(/DATABASE_URL illisible/);
    expect(run).not.toThrow(/secret-a-ne-pas-citer/);
  });

  it('refuse la désactivation globale de la vérification TLS en production', () => {
    expect(() => databaseSsl({ ...production, NODE_TLS_REJECT_UNAUTHORIZED: '0' })).toThrow(/NODE_TLS/);
  });

  it('reste sans SSL sur une base locale', () => {
    expect(databaseSsl({ NODE_ENV: 'development' })).toBe(false);
    expect(databaseSsl({ NODE_ENV: 'test', DB_SSL: 'false' })).toBe(false);
  });

  it('s’applique dès le chargement de la configuration des migrations et de l’API', () => {
    const environment = process.env;
    process.env = { ...environment, ...production, DB_SSL: 'false' };
    try {
      expect(() => jest.isolateModules(() => jest.requireActual('../typeorm.config'))).toThrow(/DB_SSL/);
    } finally {
      process.env = environment;
    }
  });
});

describe('SSL de la base : compte des migrations', () => {
  const load = (MIGRATION_DATABASE_URL: string) => {
    const environment = process.env;
    process.env = { ...environment, NODE_ENV: 'production', DB_SSL: 'true', DATABASE_URL: '', MIGRATION_DATABASE_URL };
    try {
      let options: unknown;
      jest.isolateModules(() => {
        options = jest.requireActual<{ default: { options: unknown } }>('../typeorm.config').default.options;
      });
      return options as { url: string; ssl: unknown };
    } finally {
      process.env = environment;
    }
  };

  it('s’en sert, avec la même vérification du certificat', () => {
    const url = 'postgresql://m:x@db.example.test:5432/boura';
    expect(load(url)).toMatchObject({ url, ssl: { rejectUnauthorized: true } });
  });

  it('refuse les mêmes URL affaiblies', () => {
    expect(() => load('postgresql://m:x@db.example.test/boura?sslmode=disable')).toThrow(/sslmode/);
  });
});

/**
 * Poignée de main réelle de TypeORM et `pg` avec un serveur qui ne sait que répondre
 * « SSL accepté » puis présenter son certificat.
 */
describe('SSL de la base : connexion', () => {
  const folder = mkdtempSync(join(tmpdir(), 'boura-ssl-'));
  const servers: Server[] = [];

  function certificate(name: string, host: string) {
    const key = join(folder, `${name}.key`);
    const cert = join(folder, `${name}.crt`);
    execFileSync('openssl', [
      'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', `/CN=${host}`,
      '-addext', `subjectAltName=DNS:${host}`, '-keyout', key, '-out', cert,
    ], { stdio: 'ignore' });
    return { key: readFileSync(key, 'utf8'), cert: readFileSync(cert, 'utf8') };
  }

  async function connect(server: { key: string; cert: string }, ca: string | undefined): Promise<string> {
    const fake = createServer((socket) => {
      socket.once('data', () => {
        socket.write('S');
        const secured = new TLSSocket(socket, { isServer: true, ...server });
        secured.on('error', () => secured.destroy());
        // Le chiffrement établi suffit : on raccroche au premier message
        secured.once('data', () => secured.destroy());
      });
      socket.on('error', () => socket.destroy());
    });
    servers.push(fake);
    await new Promise<void>((resolve) => fake.listen(0, 'localhost', resolve));
    const { port } = fake.address() as { port: number };

    const database = new DataSource({
      type: 'postgres', host: 'localhost', port, username: 'x', database: 'x',
      ssl: databaseSsl({ NODE_ENV: 'production', DB_SSL: 'true', ...(ca && { DB_SSL_CA: ca }) }),
    });
    try {
      await database.initialize();
      await database.destroy();
      return 'connecté';
    } catch (error) {
      return (error as { code?: string }).code ?? (error as Error).message;
    }
  }

  let good: { key: string; cert: string };
  let elsewhere: { key: string; cert: string };

  beforeAll(() => {
    good = certificate('good', 'localhost');
    elsewhere = certificate('elsewhere', 'autre.example');
  });

  afterAll(() => {
    servers.forEach((server) => server.close());
    rmSync(folder, { recursive: true, force: true });
  });

  it('termine la poignée de main avec la bonne autorité et le bon nom', async () => {
    expect(await connect(good, good.cert)).toBe('Connection terminated unexpectedly');
  });

  it('refuse un certificat d’une autorité inconnue', async () => {
    expect(await connect(good, undefined)).toBe('DEPTH_ZERO_SELF_SIGNED_CERT');
  });

  it('refuse un certificat émis pour un autre nom d’hôte', async () => {
    expect(await connect(elsewhere, elsewhere.cert)).toBe('ERR_TLS_CERT_ALTNAME_INVALID');
  });
});
