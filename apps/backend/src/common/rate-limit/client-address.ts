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
      ? { address: networkOf(forwarded), internal: false }
      : { address: 'internal', internal: true };
  }
  return { address: networkOf(request.ip ?? 'unknown'), internal: false };
}

/**
 * Un abonné IPv6 dispose au moins d'un /64 : compter adresse par adresse lui
 * donnerait un nombre de tentatives illimité.
 */
function networkOf(address: string): string {
  const [ip] = address.split('%');
  if (isIP(ip) !== 6) return address;

  // La notation pointée finale vaut deux groupes de 16 bits
  const hex = ip.replace(
    /(\d+)\.(\d+)\.(\d+)\.(\d+)$/,
    (_, a, b, c, d) =>
      `${(+a * 256 + +b).toString(16)}:${(+c * 256 + +d).toString(16)}`,
  );
  const [head, tail] = hex
    .split('::')
    .map((part) => part.split(':').filter(Boolean));
  const groups = (
    tail
      ? [...head, ...Array<string>(8 - head.length - tail.length).fill('0'), ...tail]
      : head
  ).map((group) => parseInt(group, 16));

  // ::ffff:a.b.c.d est une adresse IPv4 reçue sur une écoute IPv6
  if (groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff) {
    return groups
      .slice(6)
      .flatMap((g) => [g >> 8, g & 255])
      .join('.');
  }
  return `${groups
    .slice(0, 4)
    .map((g) => g.toString(16))
    .join(':')}::/64`;
}
