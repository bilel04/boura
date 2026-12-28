import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/** Ce que dit l'appareil de sa connexion ; une API muette se voit à l'échec des requêtes. */
export const useOnline = () => useSyncExternalStore(subscribe, () => window.navigator.onLine, () => true);
