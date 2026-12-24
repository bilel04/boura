import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { openToken, sealToken, SEALED_PREFIX, trackingEncryptionEnabled } from './tracking-token.vault';

/**
 * Au démarrage : refuse de démarrer si la clé ne permet pas de relire les jetons
 * chiffrés ; si le chiffrement est activé, chiffre ceux encore en clair.
 */
@Injectable()
export class TrackingTokenService implements OnApplicationBootstrap {
  private readonly logger = new Logger(TrackingTokenService.name);

  constructor(private readonly dataSource: DataSource) {}

  async onApplicationBootstrap(): Promise<void> {
    let sealed: { token: string }[];
    try {
      sealed = await this.dataSource.query(
        `SELECT verification_token AS token FROM orders WHERE verification_token LIKE $1 LIMIT 1`,
        [`${SEALED_PREFIX}%`],
      );
    } catch (error) {
      this.logger.error('Jetons de suivi non contrôlés', error);
      return;
    }
    // Lève si la clé manque ou n'est pas la bonne : mieux vaut ne pas démarrer
    if (sealed.length) openToken(sealed[0].token);
    if (trackingEncryptionEnabled()) {
      const count = await rewriteTokens(this.dataSource, 'seal');
      if (count) this.logger.log(`${count} jeton(s) de suivi chiffré(s)`);
    }
  }
}

/** `open` rend le clair, pour revenir à une version qui ne sait pas déchiffrer. */
export async function rewriteTokens(dataSource: DataSource, mode: 'seal' | 'open'): Promise<number> {
  const condition = mode === 'seal' ? 'NOT LIKE' : 'LIKE';
  const rows: { id: string; token: string }[] = await dataSource.query(
    `SELECT id, verification_token AS token FROM orders WHERE verification_token ${condition} $1`,
    [`${SEALED_PREFIX}%`],
  );
  const convert = mode === 'seal' ? sealToken : openToken;
  for (const { id, token } of rows) {
    await dataSource.query(
      `UPDATE orders SET verification_token = $1 WHERE id = $2 AND verification_token = $3`,
      [convert(token), id, token],
    );
  }
  return rows.length;
}

/** Retour arrière : tout déchiffrer, une fois que plus personne ne chiffre. */
export async function decryptTokens(dataSource: DataSource): Promise<number> {
  if (trackingEncryptionEnabled()) {
    throw new Error('Retirer d’abord TRACKING_TOKEN_ENCRYPT de l’API et attendre son redéploiement.');
  }
  const count = await rewriteTokens(dataSource, 'open');
  const [{ left }]: { left: number }[] = await dataSource.query(
    `SELECT count(*)::int AS left FROM orders WHERE verification_token LIKE $1`,
    [`${SEALED_PREFIX}%`],
  );
  if (left) throw new Error(`${left} jeton(s) de nouveau chiffré(s) : une instance de l’API chiffre encore.`);
  return count;
}
