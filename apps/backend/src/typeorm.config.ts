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
    max: 10, // Max connexions simultanées
    idleTimeoutMillis: 30000, // Fermer connexions inactives après 30s
    connectionTimeoutMillis: 30000, // Timeout connexion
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
