import 'reflect-metadata';
import { execFile, execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { appendFileSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { createSecuredDatabase, urlFor, withConnection } from './secured-database.fixture';

const url = process.env.BOURA_TEST_DATABASE_URL;
const postgres = url ? describe : describe.skip;
const scripts = join(__dirname, '../../../../scripts/security');
const run = promisify(execFile);
const suffix = randomUUID().replace(/-/g, '').slice(0, 16);

postgres('Sauvegarde chiffrée et restauration', () => {
  const source = `boura_backup_${suffix}`;
  const target = `boura_restore_${suffix}`;
  const folder = mkdtempSync(join(tmpdir(), 'boura-backup-'));
  const out = join(folder, 'sauvegardes');
  /** Faux Supabase Storage : une photo dans un sous-dossier, et ce qui lui est renvoyé. */
  const uploaded = new Map<string, string>();
  let storage: Server;
  /** Fichiers que le faux Storage refuse de rendre. */
  const broken = new Set<string>();
  let env: NodeJS.ProcessEnv;
  let targetAdminUrl: string;
  let dump: string;

  beforeAll(async () => {
    const { adminUrl, backupUrl } = await createSecuredDatabase(url!, source, async (db) => {
      await db.query(`INSERT INTO users (email, password_hash, name, role) VALUES ('cliente@boura.test', 'x', 'Cliente', 'ADMIN')`);
    });
    // Une sauvegarde prise avant la restriction du journal porte encore ces droits
    await withConnection(urlFor(url!, source), (db) => db.query('GRANT INSERT, UPDATE, DELETE ON migrations TO boura_api'));
    await withConnection(url!, (db) => db.query(`CREATE DATABASE ${target} OWNER boura_test_admin`));
    targetAdminUrl = urlFor(url!, target, new URL(adminUrl).username);

    storage = createServer((request, response) => {
      let body = '';
      request.on('data', (chunk) => (body += chunk));
      request.on('end', () => {
        const path = request.url!.replace('/storage/v1/object/', '');
        if (path.startsWith('list/')) {
          const { prefix } = JSON.parse(body) as { prefix: string };
          const entries = path !== 'list/bouquets' ? [] : prefix ? [{ name: 'rose.png', id: '1' }] : [{ name: 'bouquets', id: null }];
          response.end(JSON.stringify(entries));
        } else if (request.method === 'POST') {
          uploaded.set(path, body);
          response.end('{}');
        } else {
          if (broken.has(path)) response.statusCode = 500;
          response.end('image');
        }
      });
    });
    await new Promise<void>((resolve) => storage.listen(0, '127.0.0.1', resolve));

    const GNUPGHOME = mkdtempSync(join(folder, 'gpg-'));
    execFileSync('gpg', ['--batch', '--passphrase', '', '--quick-generate-key', 'sauvegarde@boura.test', 'default', 'default', 'never'],
      { env: { ...process.env, GNUPGHOME }, stdio: 'ignore' });
    env = {
      ...process.env,
      GNUPGHOME,
      PGSSLMODE: 'disable',
      BACKUP_DATABASE_URL: backupUrl,
      BACKUP_DIR: out,
      BACKUP_GPG_RECIPIENT: 'sauvegarde@boura.test',
      SUPABASE_URL: `http://127.0.0.1:${(storage.address() as AddressInfo).port}`,
      SUPABASE_SERVICE_ROLE_KEY: 'cle-de-test',
    };
  }, 60000);

  afterAll(async () => {
    storage?.close();
    if (env) execFileSync('gpgconf', ['--kill', 'all'], { env, stdio: 'ignore' });
    rmSync(folder, { recursive: true, force: true });
    await withConnection(url!, async (db) => {
      for (const database of [source, target]) await db.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
    });
  });

  it('écrit des fichiers chiffrés, sans donnée lisible ni reste de travail', async () => {
    await run(join(scripts, 'backup.sh'), [], { env });
    const files = readdirSync(out);
    dump = join(out, files.find((file) => file.endsWith('.sql.gz.gpg'))!);
    expect(files.filter((file) => file.endsWith('.gpg'))).toHaveLength(2);
    expect(files.filter((file) => file.startsWith('.'))).toEqual([]);
    for (const file of files) expect(readFileSync(join(out, file), 'latin1')).not.toContain('cliente@boura.test');
  }, 60000);

  it('refuse d’écrire dans le dépôt', async () => {
    // La racine du dépôt existe déjà : rien à créer ni à nettoyer
    await expect(run(join(scripts, 'backup.sh'), [], { env: { ...env, BACKUP_DIR: scripts } })).rejects.toThrow(/dans le dépôt/);
  });

  it('garde la base quand une photo échoue, et le signale', async () => {
    const partial = join(folder, 'partielles');
    broken.add('bouquets/bouquets/rose.png');
    try {
      await expect(run(join(scripts, 'backup.sh'), [], { env: { ...env, BACKUP_DIR: partial } })).rejects.toThrow(/INCOMPLÈTE/);
    } finally {
      broken.clear();
    }
    const files = readdirSync(partial);
    expect(files.filter((file) => file.endsWith('.sql.gz.gpg'))).toHaveLength(1);
    // Sous un autre nom : jamais prise pour une copie entière des photos
    expect(files.filter((file) => file.endsWith('.photos.tar.gpg'))).toEqual([]);
    expect(files.filter((file) => file.endsWith('.photos-partielles.tar.gpg'))).toHaveLength(1);
    expect(files.filter((file) => file.startsWith('.'))).toEqual([]);
  }, 60000);

  it('refuse de sauvegarder une table que le compte ne voit pas', async () => {
    const hidden = join(folder, 'masquees');
    const owner = urlFor(url!, source);
    await withConnection(owner, (db) => db.query('DROP POLICY boura_backup_read ON users'));
    try {
      await expect(run(join(scripts, 'backup.sh'), [], { env: { ...env, BACKUP_DIR: hidden } })).rejects.toThrow(/illisible/);
    } finally {
      await withConnection(owner, (db) => db.query(`SELECT boura_secure_table('users')`));
    }
    expect(readdirSync(hidden)).toEqual([]);
  }, 60000);

  it('restaure les données, les droits et la RLS dans une base vide', async () => {
    // Même verrou que le montage des bases : les rôles sont communs au serveur
    await withConnection(url!, async (db) => {
      const lock = db.createQueryRunner();
      await lock.query('SELECT pg_advisory_lock(761700)');
      try {
        const { stdout } = await run(join(scripts, 'restore.sh'), [dump], { env: { ...env, RESTORE_DATABASE_URL: targetAdminUrl } });
        expect(stdout).toContain('users 1');
        expect(stdout).toContain('Restauration vérifiée.');
      } finally {
        await lock.query('SELECT pg_advisory_unlock(761700)');
        await lock.release();
      }
    });
    await withConnection(urlFor(url!, target, 'boura_api'), async (db) => {
      expect(await db.query('SELECT email FROM users')).toEqual([{ email: 'cliente@boura.test' }]);
      await expect(db.query('CREATE TABLE intrus (id int)')).rejects.toThrow(/permission denied/);
    });
    await withConnection(urlFor(url!, target), async (db) => {
      // Personne d'autre que les propriétaires ne doit pouvoir rouvrir ou refermer une table
      expect(
        await db.query(
          `SELECT r AS role FROM unnest(ARRAY['anon', 'authenticated', 'service_role', 'boura_api', 'boura_backup']) r
           WHERE has_function_privilege(r, 'public.boura_secure_table(regclass)', 'EXECUTE')`,
        ),
      ).toEqual([]);
      // roles.sql, rejoué par restore.sh, a retiré les droits en trop de la sauvegarde
      expect(
        await db.query(
          `SELECT p AS privilege FROM unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) p
           WHERE has_table_privilege('boura_api', 'public.migrations', p)`,
        ),
      ).toEqual([{ privilege: 'SELECT' }]);
    });
  }, 60000);

  it('refuse de restaurer par-dessus des données, ou un fichier altéré', async () => {
    const restore = () => run(join(scripts, 'restore.sh'), [dump], { env: { ...env, RESTORE_DATABASE_URL: targetAdminUrl } });
    await expect(restore()).rejects.toThrow(/contient déjà des tables/);
    appendFileSync(dump, 'x');
    await expect(restore()).rejects.toThrow(/sha256sum|FAILED|ÉCHEC/);
  });

  it('remet les photos aux mêmes chemins', async () => {
    const archive = readdirSync(out).find((file) => file.endsWith('.photos.tar.gpg'))!;
    const photos = mkdtempSync(join(folder, 'photos-'));
    await run('bash', ['-c', 'gpg --quiet --decrypt "$0" | tar -C "$1" -xf -', join(out, archive), photos], { env });
    await run('node', [join(scripts, 'storage-copy.mjs'), 'upload', photos], { env });
    expect([...uploaded]).toEqual([['bouquets/bouquets/rose.png', 'image']]);
  });
});
