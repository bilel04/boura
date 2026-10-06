import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { bouquetKeys } from "./use-bouquets";

const HOUR_MS = 60 * 60 * 1000;
// Laisse le serveur franchir l'heure avant de redemander
const MARGIN_MS = 5 * 1000;

/**
 * « Livrable aujourd'hui » s'éteint à l'heure limite, côté serveur. Le client
 * n'en a aucune copie : il redemande donc les bouquets à chaque changement
 * d'heure, faute de quoi le badge resterait affiché tant que le cache est frais.
 * L'heure limite est une heure pleine à Tunis (UTC+1), donc aussi en UTC.
 */
export function useHourlyBouquetRefresh() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const currentHour = () => Math.floor((Date.now() - MARGIN_MS) / HOUR_MS);
    let lastHour = currentHour();
    let timer: ReturnType<typeof setTimeout>;

    const refreshIfHourChanged = () => {
      const hour = currentHour();
      if (hour === lastHour) return;
      lastHour = hour;
      queryClient.invalidateQueries({ queryKey: bouquetKeys.all });
    };

    const schedule = () => {
      const untilNextHour = HOUR_MS - ((Date.now() - MARGIN_MS) % HOUR_MS);
      timer = setTimeout(() => {
        refreshIfHourChanged();
        schedule();
      }, untilNextHour);
    };
    schedule();

    // Un onglet en arrière-plan ou un appareil en veille retarde les minuteries
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshIfHourChanged();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [queryClient]);
}
