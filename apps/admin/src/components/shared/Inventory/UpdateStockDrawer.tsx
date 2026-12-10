"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { X } from "lucide-react";
import { ApiError } from "@/lib/api/axios";
import { useUpdateStock } from "@/queries/inventory";
import type { InventoryItem } from "@/types/inventory";
import { useRef, useState } from "react";
import type { FormEvent, RefObject } from "react";
import { toast } from "sonner";
import { StockBar } from "./StockBar";

const inputClass =
  "min-h-11 w-full rounded-lg border border-herbier-field bg-background px-3 py-2";

export function UpdateStockDrawer({
  item,
  mode,
  onClose,
  triggerRef,
}: {
  item: InventoryItem;
  mode: "update" | "restock";
  onClose: () => void;
  triggerRef?: RefObject<HTMLButtonElement | null>;
}) {
  const restock = mode === "restock";
  const [quantity, setQuantity] = useState(
    restock ? "" : String(item.stockQuantity),
  );
  const [maximum, setMaximum] = useState(
    item.maxStock == null ? "" : String(item.maxStock),
  );
  const [threshold, setThreshold] = useState(String(item.stockAlertThreshold));
  const [price, setPrice] = useState(String(item.price));
  const [error, setError] = useState("");
  const [uncertain, setUncertain] = useState(false);
  const locked = useRef(false);
  const mutation = useUpdateStock(item.id);
  const maxStock = restock
    ? item.maxStock
    : maximum === ""
      ? null
      : Number(maximum);
  const newQuantity = Number(quantity) + (restock ? item.stockQuantity : 0);
  const exceedsMax = maxStock != null && newQuantity > maxStock;
  const title = restock
    ? "Réapprovisionner le stock"
    : "Mettre à jour le stock";

  function close() {
    if (!locked.current) onClose();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current || exceedsMax || uncertain) return;
    setError("");
    locked.current = true;
    try {
      const updated = await mutation.mutateAsync(
        restock
          ? { operation: "ADD", quantity: Number(quantity) }
          : {
              operation: "SET",
              quantity: Number(quantity),
              expectedQuantity: item.stockQuantity,
              maxStock,
              stockAlertThreshold: Number(threshold),
              price: Number(price),
            },
      );
      toast.success(
        `Stock mis à jour · ${updated.name} · ${updated.stockQuantity}`,
      );
      onClose();
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.statusCode > 0 &&
        err.statusCode < 500
      ) {
        setError(err.message);
      } else {
        setUncertain(true);
        setError(
          "Vérifiez le stock et les mouvements avant de saisir une nouvelle opération.",
        );
      }
    } finally {
      locked.current = false;
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        showCloseButton={false}
        restoreFocusTo={triggerRef}
        className="max-h-[92dvh] overflow-y-auto bg-herbier-canvas p-4 max-sm:inset-x-0 max-sm:top-auto max-sm:bottom-0 max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:pb-[max(1rem,env(safe-area-inset-bottom))] sm:max-w-md sm:p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <DialogTitle className="font-heading text-xl text-primary">
              {title}
            </DialogTitle>
            <DialogDescription>
              {item.name} · {item.stockQuantity} en stock
            </DialogDescription>
          </div>
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="size-11"
            aria-label="Fermer"
            onClick={close}
            disabled={mutation.isPending}
          >
            <X aria-hidden className="size-4" />
          </Button>
        </div>
        <form onSubmit={submit} className="grid gap-4">
          <fieldset
            className="grid gap-3"
            disabled={mutation.isPending || uncertain}
          >
            <legend className="sr-only">{title}</legend>
            <label className="grid gap-1.5 font-medium">
              {restock ? "Quantité à ajouter" : "Nouveau stock"}
              <input
                required
                type="number"
                className={inputClass}
                min={restock ? 1 : 0}
                step={1}
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
              />
            </label>
            {!restock && (
              <>
                <label className="grid gap-1.5 font-medium">
                  Prix unitaire (TND)
                  <input
                    required
                    type="number"
                    className={inputClass}
                    min={0}
                    step="0.01"
                    value={price}
                    onChange={(event) => setPrice(event.target.value)}
                  />
                </label>
                <label className="grid gap-1.5 font-medium">
                  Stock maximum (facultatif)
                  <input
                    type="number"
                    className={inputClass}
                    min={1}
                    step={1}
                    value={maximum}
                    onChange={(event) => setMaximum(event.target.value)}
                  />
                </label>
                <label className="grid gap-1.5 font-medium">
                  Seuil d’alerte
                  <input
                    required
                    type="number"
                    className={inputClass}
                    min={1}
                    step={1}
                    value={threshold}
                    onChange={(event) => setThreshold(event.target.value)}
                  />
                </label>
              </>
            )}
          </fieldset>
          <div className="space-y-1 rounded-lg border bg-card p-3">
            <p className="text-sm font-medium">Nouveau stock</p>
            <StockBar
              item={{
                ...item,
                stockQuantity: newQuantity,
                maxStock,
                stockAlertThreshold: Number(threshold),
              }}
            />
          </div>
          {(exceedsMax || error) && (
            <p role="alert" className="text-destructive">
              {exceedsMax
                ? `Le stock maximum (${maxStock}) serait dépassé.`
                : error}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 rounded-full"
              disabled={mutation.isPending}
              onClick={close}
            >
              {uncertain ? "Retour aux produits" : "Annuler"}
            </Button>
            {!uncertain && (
              <Button
                type="submit"
                className="min-h-11 flex-1 rounded-full sm:flex-none"
                disabled={exceedsMax || mutation.isPending}
              >
                {mutation.isPending
                  ? "Enregistrement…"
                  : restock
                    ? "Ajouter au stock"
                    : "Enregistrer"}
              </Button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
