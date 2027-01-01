"use client";

import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { openEntry } from "@/lib/pending-entry";

export function OrderCreationActions() {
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
          onClick={(event) => openEntry("reservation", event.currentTarget)}
          className="min-h-11 min-w-0 rounded-full border-primary text-primary"
        >
          <Plus aria-hidden className="size-4" />
          <span className="lg:hidden">Réservation</span>
          <span className="hidden lg:inline">Nouvelle réservation</span>
        </Button>
        <Button
          type="button"
          onClick={(event) => openEntry("sale", event.currentTarget)}
          className="min-h-11 min-w-0 rounded-full"
        >
          <Plus aria-hidden className="size-4" />
          <span className="lg:hidden">Sur place</span>
          <span className="hidden lg:inline">Commande sur place</span>
        </Button>
      </div>
    </>
  );
}
