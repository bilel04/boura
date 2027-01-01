"use client";

import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { setPendingEntry, usePendingEntry, useResumeSignal, useSaleSignal } from "@/lib/pending-entry";
import { useEffect, useRef, useState } from "react";
import { CreateDraftOrderModal } from "./CreateDraftOrderModal";
import { CreateWalkInOrderModal } from "./CreateWalkInOrderModal";

export function OrderCreationActions() {
  const [draftOpen, setDraftOpen] = useState(false);
  const [walkInOpen, setWalkInOpen] = useState(false);
  const draftTrigger = useRef<HTMLButtonElement>(null);
  const walkInTrigger = useRef<HTMLButtonElement>(null);
  const pending = usePendingEntry();
  // « Reprendre la saisie » depuis la liste rouvre la fenêtre concernée
  const resume = useResumeSignal();
  const [resumed, setResumed] = useState(resume);
  if (resumed !== resume) {
    setResumed(resume);
    if (pending?.kind === "sale") setWalkInOpen(true);
    if (pending?.kind === "reservation") setDraftOpen(true);
  }
  const sale = useSaleSignal();
  const [requested, setRequested] = useState(sale);
  if (requested !== sale) {
    setRequested(sale);
    setWalkInOpen(true);
  }
  // La saisie gardée ne survit pas à l'écran : la carte non plus
  useEffect(() => () => setPendingEntry(null), []);

  return (
    <>
      <div
        role="group"
        aria-label="Créer une commande"
        className="fixed inset-x-0 bottom-0 grid grid-cols-2 gap-2 border-t bg-card px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:static lg:flex lg:border-0 lg:bg-transparent lg:p-0"
      >
        <Button
          type="button"
          variant="outline"
          ref={draftTrigger}
          onClick={() => setDraftOpen(true)}
          className="min-h-11 min-w-0 rounded-full border-primary text-primary"
        >
          <Plus aria-hidden className="size-4" />
          <span className="lg:hidden">Réservation</span>
          <span className="hidden lg:inline">Nouvelle réservation</span>
        </Button>
        <Button
          type="button"
          ref={walkInTrigger}
          onClick={() => setWalkInOpen(true)}
          className="min-h-11 min-w-0 rounded-full"
        >
          <Plus aria-hidden className="size-4" />
          <span className="lg:hidden">Sur place</span>
          <span className="hidden lg:inline">Commande sur place</span>
        </Button>
      </div>
      <CreateDraftOrderModal
        open={draftOpen}
        triggerRef={draftTrigger}
        onClose={() => setDraftOpen(false)}
      />
      <CreateWalkInOrderModal
        open={walkInOpen}
        triggerRef={walkInTrigger}
        onClose={() => setWalkInOpen(false)}
      />
    </>
  );
}
