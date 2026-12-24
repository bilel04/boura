import { createCipheriv, createDecipheriv, createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Chiffrement du jeton de suivi d'une commande dans la base : une copie de celle-ci
 * ne suffit plus à ouvrir les commandes. Facultatif : sans `TRACKING_TOKEN_KEY`, le
 * jeton est enregistré tel quel. Les e-mails différés ont besoin de le relire, d'où un
 * chiffrement et non une empreinte.
 */
export const SEALED_PREFIX = 'enc1:';

export const KEY_PATTERN = /^[0-9a-f]{64}$/i;

function key(): Buffer | null {
  const value = process.env.TRACKING_TOKEN_KEY?.trim();
  if (!value) return null;
  if (!KEY_PATTERN.test(value)) throw new Error('TRACKING_TOKEN_KEY : 64 caractères hexadécimaux attendus');
  return Buffer.from(value, 'hex');
}

export const trackingKeyConfigured = (): boolean => key() !== null;

export function sealToken(token: string): string {
  const secret = key();
  if (!secret || !token || token.startsWith(SEALED_PREFIX)) return token;
  // Vecteur tiré du jeton : un même jeton donne toujours le même texte, sans quoi
  // TypeORM réécrirait la colonne à chaque enregistrement. Les jetons sont uniques.
  const iv = createHmac('sha256', secret).update(token).digest().subarray(0, 12);
  const cipher = createCipheriv('aes-256-gcm', secret, iv);
  const sealed = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  return SEALED_PREFIX + Buffer.concat([iv, cipher.getAuthTag(), sealed]).toString('base64url');
}

export function openToken(stored: string): string {
  if (!stored?.startsWith(SEALED_PREFIX)) return stored;
  const secret = key();
  if (!secret) throw new Error('TRACKING_TOKEN_KEY absente : des jetons de suivi sont chiffrés');
  const bytes = Buffer.from(stored.slice(SEALED_PREFIX.length), 'base64url');
  const decipher = createDecipheriv('aes-256-gcm', secret, bytes.subarray(0, 12));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8');
}

/** Comparaison en temps constant du jeton présenté avec celui de la commande. */
export function tokenMatches(expected: string, given: unknown): boolean {
  if (typeof given !== 'string' || !expected) return false;
  const [a, b] = [Buffer.from(expected), Buffer.from(given)];
  return a.length === b.length && timingSafeEqual(a, b);
}
