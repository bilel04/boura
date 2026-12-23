// Vérifie la configuration au démarrage du serveur de production : mieux vaut
// refuser de démarrer que de tomber à la première connexion.
export function register() {
  if (process.env.NODE_ENV !== "production") return;

  // Accès un à un : Next.js n'injecte que les variables nommées littéralement
  const required = {
    API_URL: process.env.API_URL,
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXTAUTH_URL: process.env.NEXTAUTH_URL,
    NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET,
    INTERNAL_API_SECRET: process.env.INTERNAL_API_SECRET,
  };
  const missing = Object.entries(required)
    .filter(([, value]) => !value)
    .map(([name]) => name);

  if (missing.length) {
    throw new Error(`Configuration incomplète : ${missing.join(", ")}`);
  }
}
