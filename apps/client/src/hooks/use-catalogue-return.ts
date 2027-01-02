import { useEffect, useRef, useState } from "react";

/**
 * Retrouver sa place au retour d'une fiche. Le bouquet ouvert est noté sur
 * l'entrée d'historique de la liste : elle ne revient qu'avec « Retour » ou un
 * rechargement, jamais par un lien.
 */
interface Position {
  id: string;
  index: number;
  // Écart entre le haut de la carte et le haut de l'écran
  offset: number;
  batches: number;
  at: number;
}

const MAX_AGE_MS = 30 * 60 * 1000;
const HIGHLIGHT_MS = 2600;
/** Le bouquet que « Retour à ma sélection » ramène à l'écran, lu par sa fiche. */
export const LAST_OPENED_KEY = "boura:selection";

// Après un rechargement, Next.js réécrit l'entrée restaurée et en efface la
// marque : « Retour » la relève avant lui
let popped: { url: string; position?: Position } | undefined;
if (typeof window !== "undefined") {
  window.addEventListener("popstate", (event) => {
    popped = { url: window.location.href, position: event.state?.bouraReturn };
  });
}

function saved(): Position | undefined {
  const position: Position | undefined =
    window.history.state?.bouraReturn ??
    (popped?.url === window.location.href ? popped.position : undefined);
  return position && Date.now() - position.at < MAX_AGE_MS ? position : undefined;
}

export function useCatalogueReturn({
  batches,
  hasNextPage,
  isFetching,
  failed,
  fetchNextPage,
  selectionKey,
}: {
  // Lots chargés ; 0 tant que la liste n'est pas là
  batches: number;
  hasNextPage: boolean;
  isFetching: boolean;
  failed: boolean;
  fetchNextPage: () => void;
  // Change avec les filtres ou le tri
  selectionKey: string;
}) {
  const grid = useRef<HTMLDivElement>(null);
  // `null` sur une visite directe
  const target = useRef<Position | null>(null);
  const [highlighted, setHighlighted] = useState<string>();

  // Lu au montage : l'entrée d'historique est alors celle de la liste
  useEffect(() => {
    target.current = saved() ?? null;
  }, []);

  // La sélection a changé : la place notée ne veut plus rien dire
  const restored = useRef(selectionKey);
  useEffect(() => {
    if (restored.current === selectionKey) return;
    target.current = null;
    popped = undefined;
  }, [selectionKey]);

  useEffect(() => {
    const wanted = target.current;
    if (!wanted || batches === 0) return;
    // Recharger d'abord le même nombre de lots
    if (batches < wanted.batches && hasNextPage && !failed) {
      if (!isFetching) fetchNextPage();
      return;
    }
    // Après le défilement que le navigateur et Next.js replacent eux-mêmes
    const timer = setTimeout(() => {
      const cards = grid.current?.querySelectorAll<HTMLElement>("[data-bouquet-id]");
      if (!cards?.length) return;
      const found = [...cards].find((card) => card.dataset.bouquetId === wanted.id);
      // Bouquet disparu entre-temps : la position voisine, sans message
      const card = found ?? cards[Math.min(wanted.index, cards.length - 1)];
      window.scrollTo({
        top: card.getBoundingClientRect().top + window.scrollY - wanted.offset,
        behavior: "instant",
      });
      card.querySelector("a")?.focus({ preventScroll: true });
      if (found) setHighlighted(wanted.id);
      target.current = null;
      popped = undefined;
    }, 50);
    return () => clearTimeout(timer);
  }, [batches, hasNextPage, isFetching, failed, fetchNextPage]);

  useEffect(() => {
    if (!highlighted) return;
    const timer = setTimeout(() => setHighlighted(undefined), HIGHLIGHT_MS);
    return () => clearTimeout(timer);
  }, [highlighted]);

  /** Au clic sur la grille, avant que la fiche s'ouvre. */
  const remember = (event: React.MouseEvent) => {
    // Un nouvel onglet laisse la liste en place
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    const clicked = event.target as HTMLElement;
    // « Ajouter au panier » est dans le lien de la carte, sans ouvrir la fiche
    if (clicked.closest("button")) return;
    const link = clicked.closest("a");
    const card = link?.closest<HTMLElement>("[data-bouquet-id]");
    if (!link || !card) return;
    const cards = [...grid.current!.querySelectorAll("[data-bouquet-id]")];
    const position: Position = {
      id: card.dataset.bouquetId!,
      index: cards.indexOf(card),
      offset: card.getBoundingClientRect().top,
      batches,
      at: Date.now(),
    };
    // `history.state` porte déjà les données de Next.js : il les reconnaît
    window.history.replaceState({ ...window.history.state, bouraReturn: position }, "");
    try {
      sessionStorage.setItem(LAST_OPENED_KEY, link.getAttribute("href") ?? "");
    } catch {
      // Stockage bloqué : la fiche s'ouvre, sans « Retour à ma sélection »
    }
  };

  return { grid, remember, highlighted };
}
