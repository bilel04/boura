// Vérifie la configuration au démarrage du serveur de production : mieux vaut
// refuser de démarrer que de tomber à la première connexion.
export function register() {
  if (process.env.NODE_ENV !== "production") return;

  // Accès nommé littéralement : Next.js n'injecte que ces variables-là
  if (!process.env.NEXT_PUBLIC_API_URL) {
    throw new Error("Configuration incomplète : NEXT_PUBLIC_API_URL");
  }
}
