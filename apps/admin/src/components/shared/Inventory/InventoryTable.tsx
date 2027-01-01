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
import { History, Pencil, Plus } from "lucide-react";
import { useRef, useState } from "react";
import type { RefObject } from "react";
import { LinkedBouquetsPanel } from "./LinkedBouquetsPanel";
import { StockBar } from "./StockBar";
import { UpdateStockDrawer } from "./UpdateStockDrawer";

type Action = "update" | "restock" | "history" | "bouquets";
const movementLabels = {
  IN: "Entrée",
  OUT: "Sortie",
  ADJUSTMENT: "Ajustement",
};

function StockHistory({
  item,
  onClose,
  triggerRef,
}: {
  item: InventoryItem;
  onClose: () => void;
  triggerRef: RefObject<HTMLElement | null>;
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
        restoreFocusTo={triggerRef}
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
  onAction: (action: Action, trigger: HTMLButtonElement) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2 lg:justify-end">
      <Button
        type="button"
        variant="outline"
        className="mr-auto min-h-11 rounded-full border-primary px-3 text-primary lg:mr-0"
        onClick={(event) => onAction("restock", event.currentTarget)}
        aria-label={`Réapprovisionner ${item.name}`}
      >
        <Plus aria-hidden className="size-4" /> Réapprovisionner
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="size-11 rounded-lg text-primary"
        onClick={(event) => onAction("update", event.currentTarget)}
        aria-label={`Modifier le stock de ${item.name}`}
        title="Modifier le stock"
      >
        <Pencil aria-hidden className="size-4" />
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="size-11 rounded-lg text-primary"
        onClick={(event) => onAction("history", event.currentTarget)}
        aria-label={`Voir les mouvements de ${item.name}`}
        title="Mouvements de stock"
      >
        <History aria-hidden className="size-4" />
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

// Pour tous les produits : au-dessus du seuil, le stock peut déjà ne plus suffire à un bouquet
function LinkedButton({
  item,
  variant,
  onOpen,
}: {
  item: InventoryItem;
  variant: "outline" | "link";
  onOpen: (trigger: HTMLButtonElement) => void;
}) {
  return (
    <Button
      type="button"
      variant={variant}
      className={variant === "link" ? "min-h-11 px-0 underline" : "min-h-11 w-full rounded-full border-primary text-primary"}
      aria-label={`Bouquets concernés par ${item.name}`}
      onClick={(event) => onOpen(event.currentTarget)}
    >
      Bouquets concernés
    </Button>
  );
}

export function InventoryTable({
  items,
  total,
  fallbackRef,
}: {
  items: InventoryItem[];
  total: number;
  /** Reçoit le focus si la ligne d'origine a quitté la liste filtrée. */
  fallbackRef: RefObject<HTMLInputElement | null>;
}) {
  const opener = useRef<HTMLButtonElement>(null);
  // Lu à la fermeture : la ligne a pu partir, et le tableau avec elle
  const [triggerRef] = useState(() => ({
    get current(): HTMLElement | null {
      return opener.current?.isConnected ? opener.current : fallbackRef.current;
    },
  }));
  const [dialog, setDialog] = useState<{
    item: InventoryItem;
    action: Action;
  } | null>(null);
  // La ligne d'où l'on vient reste repérée après la fermeture du volet
  const [visited, setVisited] = useState<string | null>(null);
  const item =
    dialog?.action === "history" || dialog?.action === "bouquets"
      ? (items.find((item) => item.id === dialog.item.id) ?? dialog.item)
      : dialog?.item;
  const close = () => setDialog(null);

  function open(
    item: InventoryItem,
    action: Action,
    trigger: HTMLButtonElement,
  ) {
    opener.current = trigger;
    setVisited(action === "bouquets" ? item.id : null);
    setDialog({ item, action });
  }

  return (
    <>
      <ul
        className="grid gap-3 sm:grid-cols-2 lg:hidden"
        aria-label="Produits en stock"
      >
        {items.map((item) => (
          <li
            key={item.id}
            className={`min-w-0 space-y-2 rounded-xl border p-3.5 ${visited === item.id ? "bg-rose" : "bg-card"}`}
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
            <LinkedButton item={item} variant="outline" onOpen={(trigger) => open(item, "bouquets", trigger)} />
            <ProductActions
              item={item}
              onAction={(action, trigger) => open(item, action, trigger)}
            />
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto rounded-xl border bg-card lg:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b text-xs text-muted-foreground">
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
                  className={`px-3 py-3 font-medium last:text-right${["Prix unitaire", "Valeur"].includes(label) ? " text-right" : ""}`}
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {items.map((item) => (
              <tr key={item.id} className={visited === item.id ? "bg-rose" : undefined}>
                <td className="px-3 py-2.5">
                  <ProductName item={item} />
                </td>
                <td className="px-3 py-2.5">
                  <StockBar item={item} />
                  <LinkedButton item={item} variant="link" onOpen={(trigger) => open(item, "bouquets", trigger)} />
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">
                  {formatPrice(item.price)}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums">
                  {formatPrice(item.price * item.stockQuantity)}
                </td>
                <td className="px-3 py-2.5">
                  <ProductActions
                    item={item}
                    onAction={(action, trigger) => open(item, action, trigger)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="border-t px-3 py-2.5 text-sm text-muted-foreground">
          {total} produit{total > 1 ? "s" : ""}
        </p>
      </div>
      <p className="text-sm text-muted-foreground lg:hidden">
        {total} produit{total > 1 ? "s" : ""}
      </p>
      {item && dialog?.action === "history" && (
        <StockHistory item={item} onClose={close} triggerRef={triggerRef} />
      )}
      {item && dialog?.action === "bouquets" && (
        <LinkedBouquetsPanel
          item={item}
          triggerRef={triggerRef}
          onClose={close}
          // Le volet cède la place à la saisie, qui rendra le focus au même bouton
          onRestock={() => setDialog({ item, action: "restock" })}
        />
      )}
      {item && (dialog?.action === "update" || dialog?.action === "restock") && (
        <UpdateStockDrawer
          item={item}
          mode={dialog.action}
          onClose={close}
          triggerRef={triggerRef}
        />
      )}
    </>
  );
}
