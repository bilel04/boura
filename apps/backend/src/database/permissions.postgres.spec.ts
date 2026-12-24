// Les résultats SQL ne sont pas typés : ce sont les assertions qui les vérifient
/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access,
   @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-return */
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { DataSource, type QueryRunner } from 'typeorm';
import { SecureTables1761750000000 } from '../migrations/1761750000000-SecureTables';
import { applyMigrations, pendingMigrations } from './migrate';
import { createSecuredDatabase, migrations, rolesScript, withConnection, withRolesLock } from './secured-database.fixture';

const url = process.env.BOURA_TEST_DATABASE_URL;
const postgres = url ? describe : describe.skip;
const EXPOSED = ['anon', 'authenticated', 'service_role'];
const OPERATIONS = ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER'];

describe('migration de sécurisation', () => {
  it('s’arrête sur Supabase tant que les rôles ne sont pas créés', async () => {
    const query = jest.fn().mockResolvedValue([{ supabase: true, api: false, migrator: false }]);
    await expect(new SecureTables1761750000000().up({ query } as unknown as QueryRunner)).rejects.toThrow(/roles\.sql/);
    expect(query).toHaveBeenCalledTimes(1);
  });
});

postgres('Droits PostgreSQL : ancien schéma sécurisé', () => {
  const database = 'boura_rights_' + randomUUID().replace(/-/g, '').slice(0, 16);
  let urls: Awaited<ReturnType<typeof createSecuredDatabase>>;
  let owner: DataSource;
  let api: DataSource;
  let migrator: DataSource;

  const tables = async () =>
    (await owner.query(`SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY 1`))
      .map((row: { tablename: string }) => row.tablename) as string[];

  /** Exécute sous un rôle sans connexion propre, puis annule tout. */
  async function as(role: string, sql: string) {
    const runner = owner.createQueryRunner();
    await runner.startTransaction();
    try {
      await runner.query(`SET LOCAL ROLE ${role}`);
      return await runner.query(sql);
    } finally {
      await runner.rollbackTransaction();
      await runner.release();
    }
  }

  beforeAll(async () => {
    urls = await createSecuredDatabase(url!, database, async (db) => {
      await db.query(`INSERT INTO users (email, password_hash, name, role) VALUES ('ancien@boura.test', 'x', 'Ancien', 'ADMIN')`);
      await db.query(`INSERT INTO settings (key, value) VALUES ('ancien', 'valeur')`);
    });
    owner = await new DataSource({ type: 'postgres', url: urls.ownerUrl }).initialize();
    api = await new DataSource({ type: 'postgres', url: urls.apiUrl }).initialize();
    migrator = await new DataSource({ type: 'postgres', url: urls.migratorUrl }).initialize();
  }, 60000);

  afterAll(async () => {
    for (const db of [owner, api, migrator]) {
      if (db?.isInitialized) await db.destroy();
    }
    await withConnection(url!, (db) => db.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`));
  });

  it('active la RLS partout, avec une politique pour l’API et une pour la sauvegarde', async () => {
    const unprotected = await owner.query(
      `SELECT relname FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r','p') AND NOT relrowsecurity`,
    );
    expect(unprotected).toEqual([]);
    const policies = (await owner.query(
      `SELECT tablename, policyname, cmd, roles::text FROM pg_policies WHERE schemaname = 'public' ORDER BY 1, 2`,
    ));
    type Policy = { tablename: string; policyname: string; cmd: string; roles: string };
    const of = (name: string) => (policies as Policy[]).filter((p) => p.policyname === name);
    for (const name of ['boura_api_all', 'boura_backup_read']) expect(of(name).map((p) => p.tablename)).toEqual(await tables());
    expect(policies).toHaveLength(2 * (await tables()).length);
    expect(new Set(of('boura_api_all').map((p) => p.roles))).toEqual(new Set(['{boura_api}']));
    expect(new Set(of('boura_backup_read').map((p) => `${p.roles} ${p.cmd}`))).toEqual(new Set(['{boura_backup} SELECT']));
  });

  it.each(EXPOSED)('ne laisse aucun droit à %s', async (role) => {
    for (const table of await tables()) {
      for (const operation of OPERATIONS) {
        const [{ allowed }] = await owner.query('SELECT has_table_privilege($1, $2, $3) AS allowed', [role, `public.${table}`, operation]);
        expect([table, operation, allowed]).toEqual([table, operation, false]);
      }
    }
    await expect(as(role, 'SELECT * FROM users')).rejects.toThrow(/permission denied/);
    await expect(as(role, `UPDATE orders SET status = status`)).rejects.toThrow(/permission denied/);
    await expect(as(role, 'DELETE FROM sessions')).rejects.toThrow(/permission denied/);
  });

  it('n’accorde rien à PUBLIC', async () => {
    const granted = await owner.query(
      `SELECT c.relname FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a
       WHERE c.relnamespace = 'public'::regnamespace AND a.grantee = 0`,
    );
    expect(granted).toEqual([]);
  });

  it('ne montre aucune ligne même si un droit était rendu par erreur', async () => {
    await owner.query('GRANT SELECT ON settings TO anon');
    try {
      expect(await as('anon', 'SELECT * FROM settings')).toEqual([]);
    } finally {
      await owner.query('REVOKE SELECT ON settings FROM anon');
    }
  });

  it('laisse l’API lire les données existantes et les écrire', async () => {
    expect(await api.query(`SELECT value FROM settings WHERE key = 'ancien'`)).toEqual([{ value: 'valeur' }]);
    await api.query(`INSERT INTO settings (key, value) VALUES ('neuf', '1')`);
    await api.query(`UPDATE settings SET value = '2' WHERE key = 'neuf'`);
    await api.query(`DELETE FROM settings WHERE key = 'neuf'`);
    const [{ id }] = await api.query(`INSERT INTO categories (name, slug) VALUES ('Essai', 'essai') RETURNING id`);
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it.each([
    'CREATE TABLE intrus (id int)',
    'ALTER TABLE users ADD intrus int',
    'ALTER TABLE users DISABLE ROW LEVEL SECURITY',
    'DROP TABLE sessions',
    'TRUNCATE sessions',
    'CREATE ROLE intrus',
    'ALTER ROLE boura_api SUPERUSER',
    'ALTER ROLE boura_api BYPASSRLS',
    'SET ROLE boura_migrator',
    'CREATE POLICY intrus ON users USING (true)',
    'DELETE FROM migrations',
    `INSERT INTO migrations (timestamp, name) VALUES (1, 'x')`,
    `SELECT boura_secure_table('users')`,
  ])('refuse à l’API : %s', async (statement) => {
    await expect(api.query(statement)).rejects.toThrow(/permission denied|must be|not permitted/);
  });

  it.each([
    'INSERT INTO settings (key, value) VALUES (\'x\', \'y\')',
    'UPDATE users SET name = \'x\'',
    'DELETE FROM users',
    'CREATE TABLE intrus (id int)',
    'SET ROLE boura_migrator',
  ])('laisse la sauvegarde lire, pas %s', async (statement) => {
    await withConnection(urls.backupUrl, async (db) => {
      expect(await db.query('SELECT email FROM users')).toEqual([{ email: 'ancien@boura.test' }]);
      await expect(db.query(statement)).rejects.toThrow(/permission denied/);
    });
  });

  it('ne donne à aucun des trois comptes de privilège d’administration', async () => {
    const roles = await owner.query(
      `SELECT rolname, rolsuper, rolcreatedb, rolcreaterole, rolbypassrls, rolreplication,
              (SELECT count(*)::int FROM pg_auth_members m WHERE m.member = r.oid) AS memberships
       FROM pg_roles r WHERE rolname IN ('boura_api', 'boura_migrator', 'boura_backup')`,
    );
    expect(roles).toHaveLength(3);
    for (const role of roles) {
      expect(role).toMatchObject({ rolsuper: false, rolcreatedb: false, rolcreaterole: false, rolbypassrls: false, rolreplication: false, memberships: 0 });
    }
    const [{ owned }] = await owner.query(`SELECT count(*)::int AS owned FROM pg_class WHERE relowner = 'boura_api'::regrole`);
    expect(owned).toBe(0);
  });

  it('permet au migrateur de faire évoluer le schéma, sans rien exposer', async () => {
    await migrator.query('ALTER TABLE users ADD essai int');
    await migrator.query('ALTER TABLE users DROP essai');
    await migrator.query(`ALTER TYPE orders_status_enum ADD VALUE IF NOT EXISTS 'ESSAI'`);
    await migrator.query('CREATE TABLE future (id serial PRIMARY KEY, note text)');

    // Avant même de la sécuriser, la nouvelle table n'est ouverte à aucun rôle exposé
    for (const role of EXPOSED) await expect(as(role, 'SELECT * FROM future')).rejects.toThrow(/permission denied/);

    await migrator.query(`SELECT boura_secure_table('future')`);
    await api.query(`INSERT INTO future (note) VALUES ('ok')`);
    expect(await api.query('SELECT note FROM future')).toEqual([{ note: 'ok' }]);
    await withConnection(urls.backupUrl, async (db) => expect(await db.query('SELECT note FROM future')).toEqual([{ note: 'ok' }]));
    await migrator.query('DROP TABLE future');
  });

  it('n’expose pas non plus une table créée par l’administrateur', async () => {
    await withConnection(urls.adminUrl, (db) => db.query('CREATE TABLE annexe (id int)'));
    for (const role of EXPOSED) await expect(as(role, 'SELECT * FROM annexe')).rejects.toThrow(/permission denied/);
    await owner.query('DROP TABLE annexe');
  });

  it('se rejoue sans erreur et laisse l’ancienne connexion utilisable', async () => {
    await withRolesLock(url!, () =>
      withConnection(urls.adminUrl, async (db) => {
        await db.query(rolesScript());
        expect(await db.query(`SELECT email FROM users`)).toEqual([{ email: 'ancien@boura.test' }]);
      }),
    );
  });

  it('dit à l’API, avec son compte, s’il manque une migration', async () => {
    const options = (classes: (new () => object)[]) => ({ type: 'postgres' as const, url: urls.apiUrl, migrations: classes });
    expect(await pendingMigrations(options(migrations()))).toEqual([]);
    class Prochaine1999999999999 {
      up = () => Promise.resolve();
      down = () => Promise.resolve();
    }
    expect(await pendingMigrations(options([...migrations(), Prochaine1999999999999]))).toEqual(['Prochaine1999999999999']);
  });

  it('n’applique qu’une fois une migration demandée par deux déploiements à la fois', async () => {
    class Essai1999999999999 {
      up = async (runner: QueryRunner) => {
        await runner.query('SELECT pg_sleep(0.3)');
        await runner.query('CREATE TABLE essai_double (id int)');
      };
      down = () => Promise.resolve();
    }
    const options = { type: 'postgres' as const, url: urls.migratorUrl, migrations: [...migrations(), Essai1999999999999] };
    try {
      const done = await Promise.all([applyMigrations(options), applyMigrations(options)]);
      expect(done.sort((a, b) => a.length - b.length)).toEqual([[], ['Essai1999999999999']]);
    } finally {
      await migrator.query('DROP TABLE IF EXISTS essai_double');
      await migrator.query(`DELETE FROM migrations WHERE name = 'Essai1999999999999'`);
    }
  }, 30000);

  it('installe une base neuve avec le seul compte migrateur', async () => {
    // Première mise en production : aucune migration n'a encore été jouée
    const other = `${database}_neuve`;
    const fresh = await createSecuredDatabase(url!, other, undefined, 0);
    try {
      await withConnection(fresh.apiUrl, async (db) => {
        await db.query(`INSERT INTO colors (name, slug, hex) VALUES ('Essai', 'essai', '#000000')`);
        expect(await db.query(`SELECT count(*)::int AS n FROM colors WHERE name = 'Essai'`)).toEqual([{ n: 1 }]);
      });
      await withConnection(fresh.ownerUrl, async (db) => {
        expect(
          await db.query(
            `SELECT count(*) FILTER (WHERE NOT relrowsecurity)::int AS open,
                    count(*) FILTER (WHERE relowner <> 'boura_migrator'::regrole)::int AS foreign_owner
             FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r', 'p')`,
          ),
        ).toEqual([{ open: 0, foreign_owner: 0 }]);
      });
    } finally {
      await withConnection(url!, (db) => db.query(`DROP DATABASE IF EXISTS ${other} WITH (FORCE)`));
    }
  }, 60000);

  it('passe aussi quand les livraisons et la sécurisation arrivent ensemble par le migrateur', async () => {
    // Autre état possible de la production : arrêtée avant les livraisons
    const other = `${database}_c7`;
    const later = await createSecuredDatabase(url!, other, undefined, 1761700000000);
    try {
      await withConnection(later.apiUrl, async (db) => {
        for (const table of ['deliveries', 'cash_handovers']) {
          expect(await db.query(`SELECT count(*)::int AS n FROM ${table}`)).toEqual([{ n: 0 }]);
        }
      });
      await withConnection(later.ownerUrl, async (db) => {
        for (const role of EXPOSED) {
          const [{ allowed }] = await db.query(
            `SELECT has_table_privilege($1, 'public.deliveries', 'SELECT') OR has_table_privilege($1, 'public.cash_handovers', 'SELECT') AS allowed`,
            [role],
          );
          expect([role, allowed]).toEqual([role, false]);
        }
      });
    } finally {
      await withConnection(url!, (db) => db.query(`DROP DATABASE IF EXISTS ${other} WITH (FORCE)`));
    }
  }, 60000);

  it('s’annule et se rejoue', async () => {
    await withConnection(urls.migratorUrl, async (db) => {
      await db.undoLastMigration();
      await db.runMigrations();
    }, migrations());
    expect((await api.query('SELECT count(*)::int AS n FROM users'))[0].n).toBe(1);
  });
});
