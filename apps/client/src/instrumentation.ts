// Vérifie la configuration au démarrage du serveur de production.
export function register() {
  if (process.env.NODE_ENV !== "production") return;

  if (!process.env.NEXT_PUBLIC_API_URL) {
    throw new Error("Configuration incomplète : NEXT_PUBLIC_API_URL");
  }
}
