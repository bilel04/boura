"use client";

import { useSyncExternalStore } from "react";
import { opening, previewTime, type OpeningSettings } from "@/lib/opening";

const MINUTE_MS = 60_000;

// Assez fréquent pour suivre le passage à 17 h sur une page restée ouverte
function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, 15_000);
  return () => clearInterval(timer);
}

const currentMinute = () => Math.floor(Date.now() / MINUTE_MS) * MINUTE_MS;

/**
 * État de l'ouverture, à jour même sur une page préparée à l'avance : le premier
 * rendu reprend l'heure du serveur (`computedAt`), puis l'heure réelle prend le relais.
 */
export function useOpening(shop: OpeningSettings | null | undefined, computedAt: number) {
  const now = useSyncExternalStore(
    subscribe,
    () => previewTime(window.location.search, shop, currentMinute()),
    () => computedAt,
  );
  return opening(shop, now);
}
