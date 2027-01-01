"use client";

import {
  clearPendingEntry,
  closeEntry,
  entryTriggers,
  resetEntries,
  useEntryOpen,
  usePendingEntry,
} from "@/lib/pending-entry";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { CreateDraftOrderModal } from "./CreateDraftOrderModal";
import { CreateWalkInOrderModal } from "./CreateWalkInOrderModal";

/**
 * Les fenêtres de saisie vivent au-dessus des écrans : une saisie restée sans
 * réponse se retrouve intacte en revenant aux commandes.
 */
export function OrderEntryWindows() {
  const sale = useEntryOpen("sale");
  const reservation = useEntryOpen("reservation");
  const pendingSale = usePendingEntry("sale");
  const pendingReservation = usePendingEntry("reservation");
  const unsaved = [pendingSale, pendingReservation].some((entry) => entry && !entry.saved);

  // Changer d'écran ferme les fenêtres ; une vérification terminée est oubliée
  const pathname = usePathname();
  const previous = useRef(pathname);
  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    closeEntry("sale");
    closeEntry("reservation");
    if (pendingSale?.saved) clearPendingEntry("sale");
    if (pendingReservation?.saved) clearPendingEntry("reservation");
  }, [pathname, pendingSale, pendingReservation]);

  useEffect(() => resetEntries, []);

  // Fermer ou recharger l'onglet perdrait la saisie : le navigateur prévient
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  return (
    <>
      <CreateDraftOrderModal
        open={reservation}
        triggerRef={entryTriggers.reservation}
        onClose={() => closeEntry("reservation")}
      />
      <CreateWalkInOrderModal
        open={sale}
        triggerRef={entryTriggers.sale}
        onClose={() => closeEntry("sale")}
      />
    </>
  );
}
