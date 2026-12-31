interface PolicyOptions {
  /** Jeton à usage unique, posé par Next.js sur ses propres scripts. */
  nonce: string;
  apiUrl?: string;
  storageUrl?: string;
  dev?: boolean;
  /** Seule la page d'aperçu s'affiche dans un cadre, et dans l'admin uniquement. */
  framed?: boolean;
}

const origin = (url?: string) =>
  url && URL.canParse(url) ? new URL(url).origin : "";

/** Politique de sécurité du contenu de l'admin : nos scripts, l'API et les photos, rien d'autre. */
export function contentSecurityPolicy({ nonce, apiUrl, storageUrl, dev, framed }: PolicyOptions): string {
  const api = origin(apiUrl);
  const directives = {
    "default-src": ["'self'"],
    // React évalue du code en développement seulement
    "script-src": ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", dev ? "'unsafe-eval'" : ""],
    // Les composants posent des styles en ligne, qu'un nonce ne couvre pas
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "blob:", "data:", origin(storageUrl)],
    // Le temps réel passe par la même adresse, en WebSocket
    "connect-src": ["'self'", api, api.replace(/^http/, "ws")],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": [framed ? "'self'" : "'none'"],
  };
  return Object.entries(directives)
    .map(([name, sources]) => [name, ...sources.filter(Boolean)].join(" "))
    .join("; ");
}
