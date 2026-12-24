// Le jeton voyage dans le fragment : le navigateur ne l'envoie à aucun serveur
export function trackingPath(orderNumber: string, token: string): string {
  return `/order-confirmation/${orderNumber}#token=${token}`;
}

/** Lit aussi `?token=`, le format des liens déjà envoyés. */
export function readTrackingToken(location: Pick<Location, "hash" | "search">): string | null {
  return (
    new URLSearchParams(location.hash.slice(1)).get("token") ??
    new URLSearchParams(location.search).get("token")
  );
}
