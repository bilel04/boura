import * as dotenv from 'dotenv';
import { DataSource, DataSourceOptions } from 'typeorm';

// Charger les variables d'environnement depuis la racine du monorepo
import { join } from 'path';
dotenv.config({ path: join(__dirname, '../../../.env') });

export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',

  // Support pour URL complète OU paramètres séparés
  //url: process.env.DATABASE_URL,

  // Alternative si tu veux utiliser des paramètres séparés
  host: process.env.DATABASE_HOST,
  port: Number.parseInt(process.env.DATABASE_PORT ?? '5432', 10),
  username: process.env.DATABASE_USER,
  password: process.env.DATABASE_PASSWORD,
  database: process.env.DATABASE_NAME,

  // Pas de synchronize en production (géré par migrations)
  synchronize: false,

  // SSL pour Railway/Supabase (production)
  ssl:
    process.env.DB_SSL === 'true'
      ? {
          rejectUnauthorized: false, // Railway nécessite false
        }
      : false,

  // Configuration pool de connexions
  extra: {
    // Le pooler Supabase (mode session) plafonne les clients à 15 (pool size) :
    // 10 par instance laisse de la marge pour les migrations et le dashboard.
    max: Number.parseInt(process.env.DB_POOL_MAX! , 10),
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

// DataSource pour les migrations CLI
const dataSource = new DataSource(dataSourceOptions);
export default dataSource;
