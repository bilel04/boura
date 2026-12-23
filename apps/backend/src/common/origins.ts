/** FRONTEND_*_URL accepte plusieurs origines séparées par des virgules. */
export const parseOrigins = (value: string | undefined): string[] =>
  (value ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

/** La première origine est l'adresse publique, celle des liens envoyés par e-mail. */
export const primaryOrigin = (value: string | undefined): string =>
  (parseOrigins(value)[0] ?? '').replace(/\/+$/, '');
