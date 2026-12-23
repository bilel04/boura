import type { CookieOptions, Response } from 'express';
import { parseOrigins } from '../common/origins';
import { SESSION_MAX_AGE_MS } from './sessions.service';

const isProduction = () => process.env.NODE_ENV === 'production';

/** `__Host-` impose HTTPS : le navigateur refuse alors tout cookie posé par un sous-domaine. */
export const sessionCookieName = () =>
  isProduction() ? '__Host-boura_session' : 'boura_session';

const options = (): CookieOptions => ({
  httpOnly: true,
  secure: isProduction(),
  sameSite: 'strict',
  path: '/',
});

export function setSessionCookie(response: Response, token: string): void {
  response.cookie(sessionCookieName(), token, { ...options(), maxAge: SESSION_MAX_AGE_MS });
}

export function clearSessionCookie(response: Response): void {
  response.clearCookie(sessionCookieName(), options());
}

export function readSessionToken(cookieHeader: string | undefined): string | undefined {
  const prefix = `${sessionCookieName()}=`;
  return cookieHeader
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix))
    ?.slice(prefix.length);
}

/**
 * `SameSite` ne sépare pas `boura.tn` de `admin.boura.tn` : avec le cookie, seule
 * l'adresse de l'admin est acceptée. Une lecture sans `Origin` ne vient pas d'un
 * script d'un autre site ; une écriture doit toujours l'annoncer.
 */
export function originAllowed(
  origin: string | undefined,
  writes: boolean,
  adminUrl: string | undefined,
): boolean {
  if (origin === undefined) return !writes;
  return parseOrigins(adminUrl).some(
    (allowed) => URL.canParse(allowed) && new URL(allowed).origin === origin,
  );
}
