import * as dotenv from 'dotenv';
import { DataSource, DataSourceOptions } from 'typeorm';

// Charger les variables d'environnement depuis la racine du monorepo
import { join } from 'path';
import { databaseSsl } from './config/database-ssl';
dotenv.config({ path: join(__dirname, '../../../.env') });

// Taille du pool : 10 par défaut quand DB_POOL_MAX est absent ou invalide
// (parseInt(undefined) donnerait NaN et pg retomberait sur 10 sans que ce soit dit).
const DEFAULT_POOL_MAX = 10;

function poolMax(): number {
  const max = Number.parseInt(process.env.DB_POOL_MAX ?? '', 10);
  return Number.isInteger(max) && max >= 1 ? max : DEFAULT_POOL_MAX;
}

export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',

  ...(process.env.DATABASE_URL
    ? { url: process.env.DATABASE_URL }
    : {
        host: process.env.DATABASE_HOST,
        port: Number.parseInt(process.env.DATABASE_PORT ?? '5432', 10),
        username: process.env.DATABASE_USER,
        password: process.env.DATABASE_PASSWORD,
        database: process.env.DATABASE_NAME,
      }),

  // Pas de synchronize en production (géré par migrations)
  synchronize: false,

  // Certificat et nom d'hôte vérifiés : voir config/database-ssl
  ssl: databaseSsl(),

  // Configuration pool de connexions
  extra: {
    // Le pooler Supabase (mode session) plafonne les clients à 15 (pool size) :
    // 10 par instance laisse de la marge pour les migrations et le dashboard.
    max: poolMax(),
    idleTimeoutMillis: 10000, // Rendre vite les connexions inactives au pooler
    connectionTimeoutMillis: 10000, // Échouer vite plutôt que rester pendu
  },

  // Entities - sera rempli au fur et à mesure
  entities: [
    __dirname + '/**/*.entity{.ts,.js}',
    // OU liste explicite (à décommenter plus tard) :
    // User,
    // Category,
    // Product,
    // Bouquet,
    // BouquetComposition,
    // Order,
    // OrderItem,
    // StockMovement,
  ],

  // Migrations
  migrations: ['dist/migrations/*.js'],

  // Logging
  logging: process.env.NODE_ENV === 'development',
  logger: 'advanced-console',
};

// DataSource des migrations : son propre compte quand MIGRATION_DATABASE_URL est donnée,
// retirée de l'environnement de l'API par sa commande de démarrage
const migrationUrl = process.env.MIGRATION_DATABASE_URL;
const dataSource = new DataSource(
  migrationUrl
    ? ({
        ...dataSourceOptions,
        url: migrationUrl,
        ssl: databaseSsl({ ...process.env, DATABASE_URL: migrationUrl }),
      } as DataSourceOptions)
    : dataSourceOptions,
);
export default dataSource;
