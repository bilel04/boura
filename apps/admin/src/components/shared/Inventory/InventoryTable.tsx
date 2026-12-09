"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDate, formatPrice } from "@/lib/format";
import { useStockMovements } from "@/queries/inventory";
import { inventoryUnitLabel } from "@/types/inventory";
import type { InventoryItem } from "@/types/inventory";
import { useState } from "react";
import { StockBar } from "./StockBar";
import { UpdateStockDrawer } from "./UpdateStockDrawer";

type Action = "update" | "restock" | "history";
const movementLabels = {
  IN: "Entrée",
  OUT: "Sortie",
  ADJUSTMENT: "Ajustement",
};

function StockHistory({
  item,
  onClose,
}: {
  item: InventoryItem;
  onClose: () => void;
}) {
  const movements = useStockMovements(item.id);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="max-h-[92dvh] overflow-auto bg-herbier-canvas p-5 sm:max-w-lg"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <DialogTitle className="text-2xl text-primary">
              Mouvements de stock
            </DialogTitle>
            <DialogDescription>
              {item.name} · {item.stockQuantity} en stock
            </DialogDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 rounded-full"
            onClick={onClose}
          >
            Fermer
          </Button>
        </div>
        {movements.isPending && <p role="status">Chargement des mouvements…</p>}
        {movements.isError && (
          <div>
            <p role="alert" className="text-destructive">
              Impossible de charger les mouvements.
            </p>
            <Button
              type="button"
              variant="outline"
              className="mt-2 min-h-11"
              onClick={() => movements.refetch()}
            >
              Réessayer
            </Button>
          </div>
        )}
        {movements.isSuccess &&
          (movements.data.length === 0 ? (
            <p>Aucun mouvement enregistré.</p>
          ) : (
            <ul className="divide-y rounded-xl border bg-card px-4">
              {movements.data.map((movement) => {
                const difference =
                  movement.newQuantity - movement.previousQuantity;
                return (
                  <li
                    key={movement.id}
                    className="flex justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="font-medium">
                        {movementLabels[movement.movementType]}
                      </p>
                      <p className="text-muted-foreground">
                        {formatDate(movement.createdAt, "d MMM yyyy · HH:mm")}
                      </p>
                      {movement.reason && (
                        <p className="break-words text-muted-foreground">
                          {movement.reason}
                        </p>
                      )}
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <p className="font-semibold">
                        {difference > 0 ? "+" : ""}
                        {difference}
                      </p>
                      <p>
                        {movement.previousQuantity} → {movement.newQuantity}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          ))}
      </DialogContent>
    </Dialog>
  );
}

function ProductActions({
  item,
  onAction,
}: {
  item: InventoryItem;
  onAction: (action: Action) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2 lg:justify-end">
      <Button
        type="button"
        className="min-h-11 rounded-full"
        onClick={() => onAction("restock")}
        aria-label={`Réapprovisionner ${item.name}`}
      >
        Réapprovisionner
      </Button>
      <Button
        type="button"
        variant="outline"
        className="min-h-11 rounded-full"
        onClick={() => onAction("update")}
        aria-label={`Modifier le stock de ${item.name}`}
      >
        Modifier
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="min-h-11 rounded-full"
        onClick={() => onAction("history")}
        aria-label={`Voir les mouvements de ${item.name}`}
      >
        Mouvements
      </Button>
    </div>
  );
}

function ProductName({ item }: { item: InventoryItem }) {
  return (
    <div className="min-w-0">
      <p className="break-words font-semibold">{item.name}</p>
      <p className="break-words text-sm text-muted-foreground">
        {[item.description, inventoryUnitLabel(item.unit)]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {!item.isAvailable && (
        <p className="text-sm text-muted-foreground">
          Indisponible en composition
        </p>
      )}
    </div>
  );
}

export function InventoryTable({ items }: { items: InventoryItem[] }) {
  const [dialog, setDialog] = useState<{
    item: InventoryItem;
    action: Action;
  } | null>(null);
  const item =
    dialog?.action === "history"
      ? (items.find((item) => item.id === dialog.item.id) ?? dialog.item)
      : dialog?.item;
  const close = () => setDialog(null);

  return (
    <>
      <ul
        className="grid gap-3 sm:grid-cols-2 lg:hidden"
        aria-label="Produits en stock"
      >
        {items.map((item) => (
          <li
            key={item.id}
            className="min-w-0 space-y-3 rounded-xl border bg-card p-4"
          >
            <div className="flex justify-between gap-3">
              <ProductName item={item} />
              <p className="shrink-0 font-semibold tabular-nums">
                {formatPrice(item.price * item.stockQuantity)}
              </p>
            </div>
            <StockBar item={item} />
            <p className="text-sm text-muted-foreground">
              {formatPrice(item.price)} l’unité
            </p>
            <ProductActions
              item={item}
              onAction={(action) => setDialog({ item, action })}
            />
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto rounded-xl border bg-card lg:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-muted">
            <tr>
              {[
                "Produit",
                "État du stock",
                "Prix unitaire",
                "Valeur",
                "Actions",
              ].map((label) => (
                <th
                  scope="col"
                  key={label}
                  className="p-4 font-medium last:text-right"
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {items.map((item) => (
              <tr key={item.id}>
                <td className="p-4">
                  <ProductName item={item} />
                </td>
                <td className="p-4">
                  <StockBar item={item} />
                </td>
                <td className="whitespace-nowrap p-4 tabular-nums">
                  {formatPrice(item.price)}
                </td>
                <td className="whitespace-nowrap p-4 tabular-nums">
                  {formatPrice(item.price * item.stockQuantity)}
                </td>
                <td className="p-4">
                  <ProductActions
                    item={item}
                    onAction={(action) => setDialog({ item, action })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {item && dialog?.action === "history" && (
        <StockHistory item={item} onClose={close} />
      )}
      {item && dialog && dialog.action !== "history" && (
        <UpdateStockDrawer item={item} mode={dialog.action} onClose={close} />
      )}
    </>
  );
}
