import { DataSource, type DataSourceOptions, type Logger, MigrationExecutor } from 'typeorm';
import cliDataSource, { dataSourceOptions } from '../typeorm.config';

/**
 * `migration:deploy` applique les migrations avec le compte migrateur, avant chaque
 * déploiement ; `--verify` refuse de démarrer l'API s'il en manque.
 *
 * Une erreur SQL peut citer des lignes entières : rien d'autre que des noms et des
 * codes n'est écrit dans les journaux.
 */
const silent: Logger = {
  logQuery: () => undefined,
  logQueryError: () => undefined,
  logQuerySlow: () => undefined,
  logSchemaBuild: () => undefined,
  logMigration: () => undefined,
  log: () => undefined,
};

async function connected<T>(options: DataSourceOptions, run: (db: DataSource) => Promise<T>): Promise<T> {
  const db = await new DataSource({ ...options, logging: false, logger: silent }).initialize();
  try {
    return await run(db);
  } finally {
    await db.destroy();
  }
}

/** Les migrations du code que la base n’a pas reçues. N’écrit rien sur une base déjà montée. */
export function pendingMigrations(options: DataSourceOptions): Promise<string[]> {
  return connected(options, async (db) =>
    (await new MigrationExecutor(db).getPendingMigrations()).map((migration) => migration.name));
}

/** Verrou de session : deux déploiements rapprochés n'appliquent pas la même migration. */
const MIGRATION_LOCK = 761750;

export function applyMigrations(options: DataSourceOptions): Promise<string[]> {
  return connected(options, async (db) => {
    // Une seule connexion pour le verrou et les migrations : le second attend, puis
    // lit la liste des migrations une fois le premier terminé
    const runner = db.createQueryRunner();
    try {
      await runner.query('SELECT pg_advisory_lock($1)', [MIGRATION_LOCK]);
      try {
        return (await new MigrationExecutor(db, runner).executePendingMigrations()).map((migration) => migration.name);
      } finally {
        await runner.query('SELECT pg_advisory_unlock($1)', [MIGRATION_LOCK]);
      }
    } finally {
      await runner.release();
    }
  });
}

export function describeFailure(error: unknown): string {
  const { code, table, constraint, message } = (error ?? {}) as Record<string, unknown>;
  // Une erreur de la base ou du réseau porte un code ; son message peut citer des données
  if (typeof code === 'string') {
    return [code, table, constraint].filter((part) => typeof part === 'string').join(' ');
  }
  // Les messages écrits dans ce dépôt : la première ligne dit quoi faire
  return typeof message === 'string' ? message.split('\n')[0] : 'erreur inconnue';
}

async function main(verify: boolean): Promise<void> {
  if (verify) {
    const pending = await pendingMigrations(dataSourceOptions);
    if (pending.length) {
      throw new Error(`Migrations à appliquer avant de démarrer : ${pending.join(', ')}`);
    }
    console.log('Base à jour.');
    return;
  }
  const done = await applyMigrations(cliDataSource.options);
  console.log(done.length ? `Migrations appliquées : ${done.join(', ')}` : 'Aucune migration à appliquer.');
}

if (require.main === module) {
  main(process.argv.includes('--verify')).catch((error: unknown) => {
    console.error(`Échec : ${describeFailure(error)}`);
    process.exit(1);
  });
}
