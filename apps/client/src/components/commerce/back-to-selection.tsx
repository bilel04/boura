"use client";

import { LAST_OPENED_KEY } from "@/hooks/use-catalogue-return";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Sur une fiche ouverte depuis le catalogue : revenir à la liste telle qu'on l'a laissée. */
export function BackToSelection() {
  const router = useRouter();
  const [fromList, setFromList] = useState(false);

  useEffect(() => {
    // La marque est posée sur l'entrée d'historique de la fiche : elle suit un rechargement
    try {
      if (sessionStorage.getItem(LAST_OPENED_KEY) === window.location.pathname) {
        sessionStorage.removeItem(LAST_OPENED_KEY);
        window.history.replaceState({ ...window.history.state, bouraFromList: true }, "");
      }
    } catch {
      // Stockage bloqué : pas de bouton de retour, la fiche reste lisible
    }
    // Lu après le montage : le serveur ne connaît pas l'historique
    const timer = setTimeout(() => setFromList(!!window.history.state?.bouraFromList));
    return () => clearTimeout(timer);
  }, []);

  if (!fromList) return null;

  return (
    <button
      type="button"
      onClick={() => router.back()}
      className="mt-2 inline-flex min-h-11 cursor-pointer items-center gap-2 text-[15px] font-semibold text-brand-dark"
    >
      <ArrowLeft aria-hidden className="size-4" />
      Retour à ma sélection
    </button>
  );
}
