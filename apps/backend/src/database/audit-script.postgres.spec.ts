import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { urlFor, withConnection } from './secured-database.fixture';

const url = process.env.BOURA_TEST_DATABASE_URL;
const postgres = url ? describe : describe.skip;
const script = readFileSync(join(__dirname, '../../../../scripts/security/audit-permissions.sql'), 'utf8');

type Row = { section: string; object: string; detail: string };

// Les cas se suivent : hors Supabase, puis un faux schéma storage de plus en plus rempli
postgres('Audit des droits : buckets Storage', () => {
  const database = 'boura_audit_' + randomUUID().replace(/-/g, '').slice(0, 16);
  let db: DataSource;

  /** Dans une transaction en lecture seule : le script ne doit rien écrire. */
  async function buckets(): Promise<Record<string, string>> {
    const runner = db.createQueryRunner();
    await runner.startTransaction();
    try {
      await runner.query('SET TRANSACTION READ ONLY');
      const rows = (await runner.query(script)) as Row[];
      expect(rows.map((row) => row.section)).toContain('01 serveur');
      return Object.fromEntries(rows.filter((row) => row.section === '12 bucket').map((row) => [row.object, row.detail]));
    } finally {
      await runner.rollbackTransaction();
      await runner.release();
    }
  }

  beforeAll(async () => {
    await withConnection(url!, (server) => server.query(`CREATE DATABASE ${database}`));
    db = await new DataSource({ type: 'postgres', url: urlFor(url!, database) }).initialize();
  });

  afterAll(async () => {
    if (db?.isInitialized) await db.destroy();
    await withConnection(url!, (server) => server.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`));
  });

  it('fonctionne sans schéma storage, sans table, puis sans bucket', async () => {
    expect(await buckets()).toEqual({});
    await db.query('CREATE SCHEMA storage');
    expect(await buckets()).toEqual({});
    await db.query('CREATE TABLE storage.buckets (id text PRIMARY KEY, public boolean, file_size_limit bigint, allowed_mime_types text[])');
    expect(await buckets()).toEqual({});
  });

  it('liste tous les types, et distingue « aucune restriction » d’une liste vide', async () => {
    await db.query(`INSERT INTO storage.buckets VALUES
      ('products', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
      ('un', false, 1024, ARRAY['image/png']),
      ('deux', true, NULL, ARRAY['video/mp4', 'image/*']),
      ('libre', true, 1024, NULL),
      ('vide', true, 1024, '{}')`);
    expect(await buckets()).toEqual({
      products: 'public=true | taille max=5242880 | types=image/gif,image/jpeg,image/png,image/webp',
      un: 'public=false | taille max=1024 | types=image/png',
      deux: 'public=true | taille max=aucune | types=image/*,video/mp4',
      libre: 'public=true | taille max=1024 | types=tous',
      vide: 'public=true | taille max=1024 | types=liste vide (à vérifier)',
    });
  });
});
