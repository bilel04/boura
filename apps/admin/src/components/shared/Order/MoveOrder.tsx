"use client";

import { Button } from "@/components/ui/button";
import { useCatalogMutation } from "@/queries/slots";
import { orderKeys } from "@/queries/orders";
import { slotsService } from "@/services/slots";
import type { Order, Shop } from "@/types";
import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { SlotPicker } from "./SlotPicker";

const input = "min-h-11 w-full rounded-lg border border-herbier-field bg-background px-3 py-2 text-foreground";

/** Changer la date ou le créneau d'une commande encore ouverte. */
export function MoveOrder({ order }: { readonly order: Order }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(order.deliveryDate?.slice(0, 10) ?? "");
  const [slotId, setSlotId] = useState(order.slotId ?? "");
  const [overbook, setOverbook] = useState(false);
  const [shop, setShop] = useState<Shop>(order.shop);
  const queryClient = useQueryClient();
  const move = useCatalogMutation(() =>
    slotsService.reschedule(order.id, { deliveryDate: date, slotId, overbook: overbook || undefined }),
  );

  if (!open) {
    return (
      <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => setOpen(true)}>
        Déplacer
      </Button>
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      await move.mutateAsync(undefined);
      await queryClient.invalidateQueries({ queryKey: orderKeys.all });
      toast.success("Commande déplacée");
      setOpen(false);
    } catch {
      // Le message de l'API s'affiche sous le formulaire
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-2 rounded-xl border p-3">
      <label className="grid gap-1.5 font-medium">
        Nouvelle date
        <input
          type="date"
          required
          className={input}
          value={date}
          onChange={(event) => {
            setDate(event.target.value);
            setSlotId("");
          }}
        />
      </label>
      <SlotPicker
        shop={shop}
        onShop={setShop}
        date={date}
        type={order.deliveryType}
        value={slotId}
        overbook={overbook}
        onChange={setSlotId}
        onOverbook={setOverbook}
      />
      {move.isError && <p role="alert" className="text-destructive">{move.error.message}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => setOpen(false)}>
          Fermer
        </Button>
        <Button type="submit" className="min-h-11 rounded-full" disabled={!slotId || move.isPending}>
          Enregistrer la date
        </Button>
      </div>
    </form>
  );
}
