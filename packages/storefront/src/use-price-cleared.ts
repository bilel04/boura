import { useEffect, useState } from "react";

// La barre fixe (boutons et marges), arrondie au-dessus pour l'encoche des téléphones
const BAR_HEIGHT = 96;

/**
 * Vrai quand l'élément `id` est entièrement au-dessus de la place que prendrait la
 * barre fixe, à l'écran ou déjà dépassé : la barre ne peut alors pas le masquer.
 */
export function usePriceCleared(id: string) {
  // Faux tant que rien n'est mesuré : la barre n'apparaît pas par-dessus le prix
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    const target = document.getElementById(id);
    if (!target) return;
    const measure = () => setCleared(target.getBoundingClientRect().bottom <= window.innerHeight - BAR_HEIGHT);
    measure();
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    // Les polices et les images déplacent le prix sans défilement
    const resized = new ResizeObserver(measure);
    resized.observe(document.body);
    return () => {
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
      resized.disconnect();
    };
  }, [id]);

  return cleared;
}
