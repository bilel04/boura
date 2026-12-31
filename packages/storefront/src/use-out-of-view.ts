import { useEffect, useState } from "react";

/** Vrai tant que l'élément `id` n'est pas entièrement à l'écran. */
export function useOutOfView(id: string) {
  // Faux tant que l'observateur n'a rien dit : même rendu serveur et navigateur
  const [away, setAway] = useState(false);

  useEffect(() => {
    const target = document.getElementById(id);
    if (!target) return;
    const observer = new IntersectionObserver(([entry]) => setAway(entry.intersectionRatio < 0.99), {
      threshold: [0, 0.99, 1],
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, [id]);

  return away;
}
