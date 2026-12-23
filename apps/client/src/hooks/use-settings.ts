import type { Schemas } from "@boura/api-types";
import { useQuery } from "@tanstack/react-query";
import { get } from "@/lib/api/client";

/** Réglages publics réglés dans l'admin (`GET /settings`). */
export type PublicSettings = Schemas["PublicSettingsDto"];

export function useSettings() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: () => get<PublicSettings>("/settings"),
  });
}

/**
 * Durée du badge « Nouveau ». Tant que l'API n'a pas répondu ou si elle échoue, 0 :
 * pas de badge plutôt qu'un badge affiché puis retiré, ou affiché alors qu'il est désactivé.
 */
export function useNewBadgeDays(): number {
  const { data } = useSettings();
  return data?.newBadgeDays ?? 0;
}
