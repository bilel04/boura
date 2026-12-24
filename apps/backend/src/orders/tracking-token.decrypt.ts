import dataSource from '../typeorm.config';
import { decryptTokens } from './tracking-token.service';

/**
 * `pnpm tracking-tokens:decrypt`, avec `TRACKING_TOKEN_KEY` : remet les jetons en
 * clair avant de revenir à une version antérieure. Retirer d'abord
 * `TRACKING_TOKEN_ENCRYPT` de l'API et attendre son redéploiement, puis seulement
 * ensuite la clé.
 */
async function main(): Promise<void> {
  await dataSource.initialize();
  try {
    console.log(`${await decryptTokens(dataSource)} jeton(s) déchiffré(s)`);
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'échec');
  process.exit(1);
});
