"use client";

import { useOpening } from "@/hooks/use-opening";
import type { OpeningSettings } from "@/lib/opening";

/** Contenu retiré dès la fermeture du jour d'ouverture, même sur une page restée ouverte. */
export function BeforeOpening({
  shop,
  computedAt,
  children,
}: {
  shop: OpeningSettings;
  computedAt: number;
  children: React.ReactNode;
}) {
  const state = useOpening(shop, computedAt)?.state;
  return state === "avant" || state === "jour-j" ? children : null;
}
