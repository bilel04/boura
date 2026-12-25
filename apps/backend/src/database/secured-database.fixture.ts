import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DataSource, QueryRunner } from 'typeorm';

/**
 * Base jetable montée comme en production : schéma d'avant la sécurisation, droits
 * par défaut de Supabase, extensions dans leur propre schéma, administrateur qui
 * n'est pas superutilisateur, puis `roles.sql` et la migration. Les rôles sont communs à tout le serveur de test et
 * y restent.
 */
const ADMIN = 'boura_test_admin';
const PASSWORD = 'test-only';
const ACCOUNTS = ['boura_api', 'boura_migrator', 'boura_backup'];
const EXPOSED = ['anon', 'authenticated', 'service_role'];
const SECURE_TIMESTAMP = 1761750000000;

export const rolesScript = () =>
  readFileSync(join(__dirname, '../../../../scripts/security/roles.sql'), 'utf8');

export function migrations(filter: (timestamp: number) => boolean = () => true) {
  const folder = join(__dirname, '../migrations');
  return readdirSync(folder)
    .filter((file) => file.endsWith('.ts') && filter(Number.parseInt(file, 10)))
    .flatMap((file) => Object.values(jest.requireActual<Record<string, new () => object>>(join(folder, file))));
}

export function urlFor(base: string, database: string, user?: string): string {
  const url = new URL(base);
  url.pathname = `/${database}`;
  if (user) {
    url.username = user;
    url.password = PASSWORD;
  }
  return url.toString();
}

export async function withConnection<T>(url: string, run: (db: DataSource) => Promise<T>, classes: (new () => object)[] = []): Promise<T> {
  const db = new DataSource({ type: 'postgres', url, migrations: classes });
  await db.initialize();
  try {
    return await run(db);
  } finally {
    await db.destroy();
  }
}

/** Les rôles sont communs au serveur : un seul `roles.sql` à la fois. */
export async function withRolesLock<T>(serverUrl: string, run: (lock: QueryRunner) => Promise<T>): Promise<T> {
  return withConnection(serverUrl, async (server) => {
    const lock = server.createQueryRunner();
    await lock.query('SELECT pg_advisory_lock(761700)');
    try {
      return await run(lock);
    } finally {
      await lock.query('SELECT pg_advisory_unlock(761700)');
      await lock.release();
    }
  });
}

export async function createSecuredDatabase(
  serverUrl: string,
  database: string,
  seed?: (db: DataSource) => Promise<void>,
  /** Les migrations d'avant ce numéro étaient déjà appliquées par l'administrateur. */
  appliedBefore = SECURE_TIMESTAMP,
  /** Arrête le migrateur avant ce numéro, pour monter un état intermédiaire. */
  upTo = Number.POSITIVE_INFINITY,
) {
  const adminUrl = urlFor(serverUrl, database, ADMIN);
  await withRolesLock(serverUrl, async (lock) => {
    const exists = async (role: string) => ((await lock.query('SELECT to_regrole($1) IS NOT NULL AS yes', [role])) as { yes: boolean }[])[0].yes;
    if (!(await exists(ADMIN))) await lock.query(`CREATE ROLE ${ADMIN} LOGIN CREATEROLE PASSWORD '${PASSWORD}'`);
    for (const role of ACCOUNTS) {
      if (await exists(role)) await lock.query(`GRANT ${role} TO ${ADMIN} WITH ADMIN OPTION`);
    }
    // Comme « postgres » chez Supabase, qui a les extensions dans son chemin
    await lock.query(`ALTER ROLE ${ADMIN} SET search_path = "$user", public, extensions`);
    await lock.query(`CREATE DATABASE ${database} OWNER ${ADMIN}`);
    await withConnection(urlFor(serverUrl, database), async (db) => {
      await db.query('CREATE SCHEMA extensions');
      await db.query('CREATE EXTENSION "uuid-ossp" WITH SCHEMA extensions');
      await db.query(`GRANT USAGE ON SCHEMA extensions TO ${ADMIN} WITH GRANT OPTION`);
    });
    // Les rôles de Boura d'abord : la migration refuse `anon` sans `boura_api`
    await withConnection(adminUrl, (db) => db.query(rolesScript()));
    for (const role of EXPOSED) {
      if (!(await exists(role))) await lock.query(`CREATE ROLE ${role} NOLOGIN${role === 'service_role' ? ' BYPASSRLS' : ''}`);
    }
    await withConnection(adminUrl, async (db) => {
      for (const kind of ['TABLES', 'SEQUENCES']) {
        await db.query(`ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ${kind} TO ${EXPOSED.join(', ')}`);
      }
      await db.query(`GRANT USAGE ON SCHEMA public TO ${EXPOSED.join(', ')}`);
    });
    // Sans rien à appliquer, TypeORM créerait quand même le journal, au nom de l'administrateur :
    // sur une base neuve, c'est le migrateur qui doit le créer
    const earlier = migrations((t) => t < appliedBefore);
    if (earlier.length) await withConnection(adminUrl, (db) => db.runMigrations(), earlier);
    if (seed) await withConnection(adminUrl, seed);
    await withConnection(adminUrl, (db) => db.query(rolesScript()));
    for (const role of ACCOUNTS) {
      await lock.query(`ALTER ROLE ${role} PASSWORD '${PASSWORD}'`);
    }
    // Comme en production : la suite passe par le compte migrateur
    await withConnection(urlFor(serverUrl, database, 'boura_migrator'), (db) => db.runMigrations(), migrations((t) => t < upTo));
  });
  return {
    adminUrl,
    apiUrl: urlFor(serverUrl, database, 'boura_api'),
    migratorUrl: urlFor(serverUrl, database, 'boura_migrator'),
    backupUrl: urlFor(serverUrl, database, 'boura_backup'),
    ownerUrl: urlFor(serverUrl, database),
  };
}
