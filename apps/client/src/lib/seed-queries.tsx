"use client";

import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useMemo } from "react";

/**
 * Place dans le cache les données lues par le serveur, pendant le rendu : elles
 * figurent dans le premier HTML, puis React Query prend le relais.
 *
 * `HydrationBoundary` ne convient pas ici : l'en-tête a déjà ouvert les requêtes
 * des catégories et de la boutique, qu'il ne remplirait qu'après le rendu.
 */
export function SeedQueries({
  entries,
  at,
  children,
}: {
  entries: [QueryKey, unknown][];
  /** Heure de lecture côté serveur : une réponse plus récente du cache l'emporte. */
  at: number;
  children: React.ReactNode;
}) {
  const client = useQueryClient();

  useMemo(() => {
    for (const [key, data] of entries) {
      // `undefined` : la lecture a échoué, le navigateur réessaiera
      if (data === undefined) continue;
      if ((client.getQueryState(key)?.dataUpdatedAt ?? 0) >= at) continue;
      client.setQueryData(key, data, { updatedAt: at });
    }
  }, [client, entries, at]);

  return children;
}
