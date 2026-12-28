"use client";

import { FieldError } from "@/components/shared/FieldError";

import { AmountBox } from "@/components/shared/AmountBox";
import { ShopSelect } from "@/components/shared/ShopSelect";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ApiError } from "@/lib/api/axios";
import { formatPrice } from "@/lib/format";
import { STATUS_TRANSITIONS } from "@/lib/order-status.config";
import { useUpdateOrderStatus } from "@/queries/orders";
import type { Order, Shop } from "@/types";
import { CircleX } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { refundableCents } from "./OrderRefunds";

const field = "min-h-11 w-full rounded-lg border border-input bg-card px-3 py-2";

const MONEY = [
  ["NOW", "Je le rends maintenant", "En espèces"],
  ["LATER", "Je le rendrai plus tard", "La commande reste « À rembourser »"],
  ["NONE", "Rien à rendre", "La boutique garde la somme"],
] as const;

/** L'annulation, dans la rangée des actions : un choix pour l'argent, un motif, un bouton qui dit l'effet. */
export function CancelOrder({ order }: { readonly order: Order }) {
  const mutation = useUpdateOrderStatus(order.id);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [stock, setStock] = useState<"RETURN" | "LOSS">();
  const [choice, setChoice] = useState<"NOW" | "LATER" | "NONE">();
  const [handedTo, setHandedTo] = useState("");
  const [shop, setShop] = useState<Shop>(order.shop);
  const [error, setError] = useState("");
  const locked = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);

  if (!STATUS_TRANSITIONS[order.status].includes("CANCELLED")) return null;

  // Une fois la préparation commencée, rien n'est supposé : l'admin choisit
  const needsStock = order.status === "PREPARING" || order.status === "READY";
  const owed = refundableCents(order);
  const amount = formatPrice(owed / 100);
  const effect = owed > 0 && choice
    ? { NOW: `Annuler et noter ${amount} rendus`, LATER: `Annuler · ${amount} à rembourser`, NONE: "Annuler · rien à rendre" }[choice]
    : "Annuler la commande";

  function close() {
    if (locked.current) return;
    setOpen(false);
    setReason("");
    setStock(undefined);
    setChoice(undefined);
    setHandedTo("");
    setShop(order.shop);
    setError("");
  }

  async function cancel() {
    if (locked.current) return;
    // Le bouton reste actif et dit ce qui manque
    const missing = needsStock && !stock
      ? "Choisissez ce que deviennent les fleurs"
      : owed > 0 && !choice
        ? "Choisissez ce que devient l’argent"
        : !reason.trim() ? "Indiquez le motif" : "";
    setError(missing);
    if (missing) return;
    locked.current = true;
    const money = owed > 0;
    try {
      await mutation.mutateAsync({
        status: "CANCELLED",
        // Payée, l'API écrit elle-même le motif dans le suivi : ne pas l'envoyer deux fois
        notes: money ? undefined : reason.trim(),
        stockDisposition: needsStock ? stock : undefined,
        refundChoice: money ? choice : undefined,
        refundReason: money ? reason.trim() : undefined,
        refundAmount: money ? owed / 100 : undefined,
        refundShop: money && choice === "NOW" ? shop : undefined,
        refundHandedTo: money && choice === "NOW" ? handedTo.trim() || undefined : undefined,
      });
      setOpen(false);
      toast.success("Commande annulée");
    } catch (cause) {
      setError(
        cause instanceof ApiError && cause.statusCode >= 400 && cause.statusCode < 500
          ? cause.message
          : "L’annulation n’a pas pu être confirmée. Actualisez la fiche avant de réessayer.",
      );
    } finally {
      locked.current = false;
    }
  }

  return (
    // Dernier de la rangée et à l’écart : visible sans se confondre avec l’action principale
    <div className="order-last grid sm:ml-auto">
      <Button
        ref={trigger}
        type="button"
        variant="outline"
        className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
        onClick={() => setOpen(true)}
      >
        <CircleX aria-hidden className="size-4" /> Annuler la commande
      </Button>
      {open && (
        <Dialog open onOpenChange={(next) => { if (!next) close(); }}>
          <DialogContent restoreFocusTo={trigger} showCloseButton={false} className="max-h-[92dvh] overflow-y-auto bg-herbier-canvas p-5 sm:max-w-[480px]">
            <DialogTitle className="font-heading text-xl text-primary">Annuler la commande</DialogTitle>
            <DialogDescription>{order.orderNumber} · {order.customerName}</DialogDescription>
            {needsStock && (
              <fieldset className="grid gap-1 text-sm" disabled={mutation.isPending}>
                <legend className="mb-1 font-medium">Les fleurs sont déjà sorties du stock</legend>
                {([["RETURN", "Remettre en stock"], ["LOSS", "Compter en perte"]] as const).map(([value, label]) => (
                  <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border bg-card px-3 py-2 has-checked:border-primary has-checked:bg-rose-soft">
                    <input type="radio" className="size-5 shrink-0 accent-primary" name="stockDisposition" value={value} checked={stock === value} onChange={() => { setStock(value); setError(""); }} />
                    {label}
                  </label>
                ))}
              </fieldset>
            )}
            {owed > 0 && <AmountBox tone="due" label="Déjà encaissé" amount={amount} />}
            {owed > 0 && (
              <fieldset className="grid gap-2 text-sm" disabled={mutation.isPending}>
                <legend className="mb-1 font-medium">Que devient l’argent ?</legend>
                {MONEY.map(([value, label, hint]) => (
                  <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border bg-card px-3 py-2 has-checked:border-primary has-checked:bg-rose-soft">
                    <input type="radio" name="refundChoice" value={value} className="size-5 shrink-0 accent-primary" aria-label={label} checked={choice === value} onChange={() => { setChoice(value); setError(""); }} />
                    <span><span className="block font-medium">{label}</span><span className="text-muted-foreground">{hint}</span></span>
                  </label>
                ))}
                {choice === "NOW" && <ShopSelect label="Caisse qui rend l’argent" value={shop} onChange={setShop} />}
                {choice === "NOW" && (
                  <label className="grid gap-1.5 font-medium">
                    Remis à, si ce n’est pas l’acheteur (facultatif)
                    <input className={field} maxLength={120} value={handedTo} onChange={(event) => setHandedTo(event.target.value)} />
                  </label>
                )}
              </fieldset>
            )}
            <label className="grid gap-1.5 text-sm font-medium">
              Motif
              <textarea
                rows={3}
                className={field}
                maxLength={500}
                value={reason}
                disabled={mutation.isPending}
                aria-describedby="cancel-reason-hint"
                onChange={(event) => { setReason(event.target.value); setError(""); }}
              />
            </label>
            <p id="cancel-reason-hint" className="-mt-2 text-xs text-muted-foreground">{order.customerEmail ? "Le client le reçoit dans l’e-mail d’annulation." : "Le client le lira si vous lui envoyez le message WhatsApp."}</p>
            {error && <FieldError>{error}</FieldError>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="neutral" className="min-h-11 rounded-full" onClick={close} disabled={mutation.isPending}>
                Garder la commande
              </Button>
              <Button type="button" variant="destructive" className="min-h-11 rounded-full" disabled={mutation.isPending} onClick={() => void cancel()}>
                {mutation.isPending ? "Annulation…" : effect}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
