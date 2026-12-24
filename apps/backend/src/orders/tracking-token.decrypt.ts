import dataSource from '../typeorm.config';
import { rewriteTokens } from './tracking-token.service';

/**
 * `pnpm tracking-tokens:decrypt`, avec `TRACKING_TOKEN_KEY` : remet les jetons en
 * clair avant de revenir à une version antérieure. Retirer ensuite la clé de l'API,
 * sans quoi elle les rechiffre à son prochain démarrage.
 */
async function main(): Promise<void> {
  await dataSource.initialize();
  try {
    console.log(`${await rewriteTokens(dataSource, 'open')} jeton(s) déchiffré(s)`);
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'échec');
  process.exit(1);
});
