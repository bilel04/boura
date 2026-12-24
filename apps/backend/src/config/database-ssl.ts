import { readFileSync } from 'node:fs';
import { isIP } from 'node:net';
import { join } from 'node:path';
import { rootCertificates } from 'node:tls';

/**
 * Racine publique de Supabase, absente des autorités connues de Node. Même chemin
 * depuis `src/config` et `dist/config`.
 */
const SUPABASE_CA_FILE = join(__dirname, '../../certs/supabase-prod-ca-2021.crt');

/** `pg` laisse ces paramètres de l'URL écraser en silence l'option `ssl`. */
const URL_SSL_PARAMETERS = [
  'ssl',
  'sslmode',
  'sslcert',
  'sslkey',
  'sslrootcert',
  'sslnegotiation',
  'uselibpqcompat',
];

/**
 * Chiffrement de la connexion à PostgreSQL, pour l'API, les migrations et les
 * scripts : le certificat du serveur et son nom d'hôte sont toujours vérifiés.
 */
export function databaseSsl(
  env: NodeJS.ProcessEnv = process.env,
): { rejectUnauthorized: true; ca: string | string[] } | false {
  const production = env.NODE_ENV === 'production';

  if (production && env.NODE_TLS_REJECT_UNAUTHORIZED === '0') {
    throw new Error('NODE_TLS_REJECT_UNAUTHORIZED=0 désactive toute vérification TLS : à retirer');
  }
  if (env.DB_SSL !== 'true') {
    if (production) throw new Error('DB_SSL doit valoir "true" en production');
    return false;
  }

  // Sur une adresse IP, `pg` ne transmet aucun nom : Node comparerait le certificat à « localhost »
  if (hosts(env).some((host) => isIP(host.replace(/^\[|\]$/g, '')))) {
    throw new Error('Base de données : donner un nom d’hôte, pas une adresse IP, pour vérifier le certificat');
  }

  const overriding = urlParameters(env.DATABASE_URL);
  if (overriding.length) {
    throw new Error(
      `DATABASE_URL : retirer ${overriding.join(', ')}, la vérification du certificat en dépendrait`,
    );
  }

  const ownCa = env.DB_SSL_CA?.trim().replaceAll('\\n', '\n');
  return {
    rejectUnauthorized: true,
    ca: ownCa || [...rootCertificates, readFileSync(SUPABASE_CA_FILE, 'utf8')],
  };
}

/** Tous les endroits d'où `pg` peut tirer l'hôte. */
function hosts({ DATABASE_URL: url, DATABASE_HOST: host }: NodeJS.ProcessEnv): string[] {
  if (!url) return host ? [host] : [];
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    // Sans citer l'erreur : elle reprendrait l'URL et son mot de passe
    throw new Error('DATABASE_URL illisible : encoder les caractères spéciaux du mot de passe');
  }
  return [parsed.hostname, parsed.searchParams.get('host') ?? ''];
}

/** Les noms seuls : l'URL contient le mot de passe et ne doit apparaître nulle part. */
function urlParameters(url: string | undefined): string[] {
  const query = url?.split('?').slice(1).join('?');
  if (!query) return [];
  const names = [...new URLSearchParams(query).keys()].map((name) => name.toLowerCase());
  return URL_SSL_PARAMETERS.filter((name) => names.includes(name));
}
