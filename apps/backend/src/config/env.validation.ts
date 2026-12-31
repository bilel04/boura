import { KEY_PATTERN } from '../orders/tracking-token.vault';

/** Variables sans lesquelles l'API ne doit pas démarrer en production. */
export const REQUIRED_IN_PRODUCTION = [
  'DATABASE_URL',
  'JWT_SECRET',
  'FRONTEND_CLIENT_URL',
  'FRONTEND_ADMIN_URL',
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'RESEND_API_KEY',
  'RESEND_FROM_EMAIL',
  'ADMIN_EMAIL',
  'INTERNAL_API_SECRET',
  'TRUST_PROXY_HOPS',
] as const;

const SECRETS = ['JWT_SECRET', 'INTERNAL_API_SECRET'];
const MIN_SECRET_LENGTH = 32;

const NODE_ENVS = ['production', 'development', 'test'];

/**
 * Une faute de frappe, ou un oubli, couperait en silence les contrôles ci-dessous et
 * le cookie sécurisé. Sur Railway, seul « production » est admis ; en local, la
 * variable peut rester absente.
 */
function assertNodeEnv(env: Record<string, unknown>): void {
  const { NODE_ENV: name, RAILWAY_ENVIRONMENT_ID: hosted } = env;
  const expected = hosted ? ['production'] : NODE_ENVS;
  if (expected.includes(name as string) || (!hosted && !name)) return;
  throw new Error(`Configuration incomplète :\n- NODE_ENV : ${expected.join(', ')} attendu`);
}

/** Nomme toutes les variables fautives en une fois, sans jamais citer de valeur. */
export function validateEnv(
  env: Record<string, unknown>,
): Record<string, unknown> {
  assertNodeEnv(env);
  if (env.NODE_ENV !== 'production') return env;

  const value = (name: string) => {
    const raw = env[name];
    return typeof raw === 'string' ? raw.trim() : '';
  };
  const problems: string[] = REQUIRED_IN_PRODUCTION.filter(
    (name) => !value(name),
  ).map((name) => `${name} : absente`);

  for (const name of SECRETS) {
    // Les exemples de .env.example sont publics : n'importe qui signerait avec
    if (value(name).startsWith('your-')) {
      problems.push(`${name} : valeur d'exemple à remplacer`);
    } else if (value(name) && value(name).length < MIN_SECRET_LENGTH) {
      problems.push(`${name} : ${MIN_SECRET_LENGTH} caractères au moins`);
    }
  }
  if (value('TRACKING_TOKEN_KEY') && !KEY_PATTERN.test(value('TRACKING_TOKEN_KEY'))) {
    problems.push('TRACKING_TOKEN_KEY : 64 caractères hexadécimaux');
  }
  // Une autre écriture que « true » laisserait les jetons en clair sans le dire
  if (!['', 'true', 'false'].includes(value('TRACKING_TOKEN_ENCRYPT'))) {
    problems.push('TRACKING_TOKEN_ENCRYPT : « true » ou « false »');
  }
  if (value('TRACKING_TOKEN_ENCRYPT') === 'true' && !value('TRACKING_TOKEN_KEY')) {
    problems.push('TRACKING_TOKEN_KEY : absente alors que le chiffrement est activé');
  }
  // Le compte qui modifie le schéma n'a rien à faire dans le processus de l'API
  if (value('MIGRATION_DATABASE_URL')) {
    problems.push('MIGRATION_DATABASE_URL : à retirer avant de démarrer l’API (env -u MIGRATION_DATABASE_URL …)');
  }
  if (value('TRUST_PROXY_HOPS') && !/^\d+$/.test(value('TRUST_PROXY_HOPS'))) {
    problems.push('TRUST_PROXY_HOPS : un nombre entier de proxys');
  }

  if (problems.length) {
    throw new Error(`Configuration incomplète :\n- ${problems.join('\n- ')}`);
  }
  return env;
}
