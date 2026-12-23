/** Variables sans lesquelles l'API ne doit pas démarrer en production. */
export const REQUIRED_IN_PRODUCTION = [
  'DATABASE_URL',
  'JWT_SECRET',
  'REFRESH_TOKEN_SECRET',
  'FRONTEND_CLIENT_URL',
  'FRONTEND_ADMIN_URL',
  'UPSTASH_REDIS_REST_URL',
  'UPSTASH_REDIS_REST_TOKEN',
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'RESEND_API_KEY',
  'RESEND_FROM_EMAIL',
  'ADMIN_EMAIL',
  'INTERNAL_API_SECRET',
  'TRUST_PROXY_HOPS',
] as const;

const SECRETS = ['JWT_SECRET', 'REFRESH_TOKEN_SECRET', 'INTERNAL_API_SECRET'];
const MIN_SECRET_LENGTH = 32;

/** Nomme toutes les variables fautives en une fois, sans jamais citer de valeur. */
export function validateEnv(
  env: Record<string, unknown>,
): Record<string, unknown> {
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
  if (
    value('JWT_SECRET') &&
    value('JWT_SECRET') === value('REFRESH_TOKEN_SECRET')
  ) {
    problems.push('REFRESH_TOKEN_SECRET : doit différer de JWT_SECRET');
  }
  if (value('TRUST_PROXY_HOPS') && !/^\d+$/.test(value('TRUST_PROXY_HOPS'))) {
    problems.push('TRUST_PROXY_HOPS : un nombre entier de proxys');
  }

  if (problems.length) {
    throw new Error(`Configuration incomplète :\n- ${problems.join('\n- ')}`);
  }
  return env;
}
