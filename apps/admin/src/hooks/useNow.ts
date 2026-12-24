import { useEffect, useState } from "react";

/** Un écran reste ouvert toute la journée : l'heure avance même quand rien d'autre ne bouge. */
export function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = setInterval(tick, 30_000);
    // Un appareil qui sort de veille n'attend pas le prochain tour
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return now;
}
