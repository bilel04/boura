import { createHash, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import type { Request } from 'express';

export interface ClientAddress {
  /** Adresse du visiteur, ou `internal` pour un serveur Next.js qui n'en transmet pas. */
  address: string;
  internal: boolean;
}

const digest = (value: string) => createHash('sha256').update(value).digest();

/**
 * `X-Client-IP` n'est cru que s'il accompagne le secret partagé avec les serveurs
 * Next.js. `X-Forwarded-For` n'est lu que par Express, selon TRUST_PROXY_HOPS.
 */
export function clientAddress(
  request: Request,
  secret: string | undefined,
): ClientAddress {
  const given = request.headers['x-internal-secret'];
  if (
    secret &&
    typeof given === 'string' &&
    timingSafeEqual(digest(given), digest(secret))
  ) {
    const forwarded = request.headers['x-client-ip'];
    return typeof forwarded === 'string' && isIP(forwarded)
      ? { address: forwarded, internal: false }
      : { address: 'internal', internal: true };
  }
  return { address: request.ip ?? 'unknown', internal: false };
}
