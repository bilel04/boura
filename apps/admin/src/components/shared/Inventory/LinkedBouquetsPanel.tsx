"use client";

import { BouquetStatusBadge } from "@/components/shared/Bouquet/BouquetStatusBadge";
import { EditBouquetDrawer } from "@/components/shared/Bouquet/EditBouquetDrawer";
import { EmptyState } from "@/components/shared/LoadState";
import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useLinkedBouquets } from "@/queries/bouquets";
import type { Bouquet } from "@/types/bouquet";
import type { InventoryItem } from "@/types/inventory";
import { Flower2, Plus, RotateCcw, X } from "lucide-react";
import Image from "next/image";
import { useRef, useState, type RefObject } from "react";

/** Ce que le stock d'un produit d'une composition doit atteindre pour qu'elle se vende. */
function required(line: Bouquet["compositions"][number]) {
  return Math.max(line.product.stockAlertThreshold, line.quantity);
}

// Le stock vient de la réponse qui donne le statut : celui de la liste des produits peut dater
function stockOf(bouquets: Bouquet[], item: InventoryItem) {
  const line = bouquets.flatMap((bouquet) => bouquet.compositions).find((one) => one.productId === item.id);
  return line?.product.stockQuantity ?? item.stockQuantity;
}

/** Ce que le site montre de ce bouquet, et ce qui le ferait revenir en vente. */
function publicState(bouquet: Bouquet, item: InventoryItem) {
  switch (bouquet.status) {
    case "available":
      return { title: "Fiche publique", lines: ["En vente, visible dans le catalogue."] };
    case "on_order":
      return {
        title: "Fiche publique",
        lines: ["Hors du catalogue. La fiche s’ouvre par son lien.", "Le stock ne change pas son statut."],
      };
    case "retired":
      return {
        title: "Non public",
        lines: ["Le site n’affiche ni la carte, ni la fiche.", "Ne reviendra pas seul en vente."],
      };
    default: {
      const lines = ["Hors du catalogue. La fiche s’ouvre encore par son lien."];
      const mine = bouquet.compositions.filter((line) => line.productId === item.id);
      const needed = Math.max(...mine.map(required));
      const others = bouquet.compositions
        .filter((line) => line.productId !== item.id && line.product.stockQuantity < required(line))
        .map((line) => line.product.name);
      if (stockOf([bouquet], item) < needed) {
        lines.push(`Revient en vente dès ${needed} en stock pour ce produit.`);
        if (others.length > 0) lines.push(`Il manque aussi : ${others.join(", ")}.`);
      } else if (others.length > 0) {
        lines.push(`Ce produit suffit. Il manque : ${others.join(", ")}.`);
      }
      return { title: "Fiche publique", lines };
    }
  }
}

function LinkedBouquet({
  bouquet,
  item,
  onOpen,
}: {
  readonly bouquet: Bouquet;
  readonly item: InventoryItem;
  readonly onOpen: (trigger: HTMLButtonElement) => void;
}) {
  const image = bouquet.images?.thumbnail ?? bouquet.images?.main;
  const quantity = bouquet.compositions
    .filter((line) => line.productId === item.id)
    .reduce((sum, line) => sum + line.quantity, 0);
  const state = publicState(bouquet, item);

  return (
    <li className="min-w-0 space-y-2 rounded-xl border bg-card p-3.5">
      <div className="flex items-start gap-3">
        <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-t-full rounded-b-lg bg-[var(--secondary-container)] text-primary">
          {image ? (
            <Image src={image} alt="" width={56} height={56} className="size-full object-cover" />
          ) : (
            <Flower2 aria-hidden className="size-5" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="break-words font-semibold">{bouquet.name}</h3>
          <p className="text-muted-foreground">
            {quantity} par bouquet · {stockOf([bouquet], item)} en stock
          </p>
        </div>
        <BouquetStatusBadge status={bouquet.status} />
      </div>
      <div className="rounded-lg bg-herbier-canvas p-2.5">
        <p className="font-semibold">{state.title}</p>
        {state.lines.map((line) => (
          <p key={line} className="break-words text-muted-foreground">{line}</p>
        ))}
      </div>
      <Button
        type="button"
        variant="outline"
        className="min-h-11 w-full rounded-full text-primary"
        aria-label={`Ouvrir la fiche ${bouquet.name}`}
        onClick={(event) => onOpen(event.currentTarget)}
      >
        Ouvrir la fiche
      </Button>
    </li>
  );
}

function summary(total: number, loaded: Bouquet[]) {
  const count = `${total} bouquet${total > 1 ? "s" : ""}`;
  // Tant que tout n'est pas chargé, le nombre de fiches publiques n'est pas connu
  if (total === 0 || loaded.length < total) return count;
  const shown = loaded.filter((bouquet) => bouquet.status !== "retired").length;
  if (shown === total) return `${count}, ${total > 1 ? "tous avec une fiche publique" : "avec une fiche publique"}`;
  if (shown === 0) return `${count}, ${total > 1 ? "aucun n’a" : "il n’a pas"} de fiche publique`;
  return `${count}, ${shown} ${shown > 1 ? "ont" : "seul a"} une fiche publique`;
}

export function LinkedBouquetsPanel({
  item,
  triggerRef,
  onClose,
  onRestock,
}: {
  readonly item: InventoryItem;
  readonly triggerRef: RefObject<HTMLElement | null>;
  readonly onClose: () => void;
  readonly onRestock: () => void;
}) {
  const linked = useLinkedBouquets({ productId: item.id });
  const bouquets = linked.data?.pages.flatMap((page) => page.data) ?? [];
  const total = linked.data?.pages[0]?.total;
  const [edit, setEdit] = useState<Bouquet | null>(null);
  const editTrigger = useRef<HTMLButtonElement>(null);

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
        className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden bg-herbier-canvas p-0 max-sm:inset-x-0 max-sm:top-auto max-sm:bottom-0 max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-t-2xl max-sm:rounded-b-none sm:top-0 sm:right-0 sm:left-auto sm:h-dvh sm:max-h-dvh sm:max-w-md sm:translate-x-0 sm:translate-y-0 sm:rounded-none"
      >
        <header className="flex shrink-0 items-start justify-between gap-2 border-b bg-card px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <DialogTitle className="font-heading text-xl text-primary">
              Bouquets concernés
            </DialogTitle>
            <DialogDescription>
              {item.name} · {stockOf(bouquets, item)} en stock
            </DialogDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-11 shrink-0 rounded-lg text-primary"
            aria-label="Fermer"
            onClick={onClose}
          >
            <X aria-hidden className="size-5" />
          </Button>
        </header>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4 sm:px-5">
          {linked.isPending ? (
            <p role="status">Chargement des bouquets…</p>
          ) : total === undefined ? (
            <Notice
              tone="red"
              action={
                <Button type="button" variant="outline" className="min-h-11 shrink-0" onClick={() => void linked.refetch()}>
                  <RotateCcw aria-hidden /> Réessayer
                </Button>
              }
            >
              <p className="font-semibold">Données indisponibles</p>
              <p>Impossible de savoir quels bouquets utilisent ce produit. Il y en a peut-être.</p>
            </Notice>
          ) : total === 0 ? (
            <EmptyState
              title="Aucune composition"
              text={`Aucun bouquet n’utilise ce produit. ${item.stockQuantity > 0 ? "Son stock" : "Sa rupture"} ne change rien sur boura.tn.`}
            />
          ) : (
            <>
              <p role="status">{summary(total, bouquets)}</p>
              <ul className="space-y-3" aria-label="Bouquets concernés">
                {bouquets.map((bouquet) => (
                  <LinkedBouquet
                    key={bouquet.id}
                    bouquet={bouquet}
                    item={item}
                    onOpen={(trigger) => {
                      editTrigger.current = trigger;
                      setEdit(bouquet);
                    }}
                  />
                ))}
              </ul>
              {linked.isFetchNextPageError && (
                <p role="alert" className="text-destructive">Impossible de charger la suite.</p>
              )}
              {linked.hasNextPage && (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 w-full rounded-full"
                  disabled={linked.isFetchingNextPage}
                  onClick={() => void linked.fetchNextPage()}
                >
                  {linked.isFetchingNextPage ? "Chargement…" : "Charger plus de bouquets"}
                </Button>
              )}
            </>
          )}
        </div>
        <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
          <Button type="button" variant="neutral" className="min-h-11 rounded-full" onClick={onClose}>
            <span>Retour<span className="max-[359px]:sr-only"> à la liste</span></span>
          </Button>
          <Button type="button" className="min-h-11 flex-1 rounded-full sm:flex-none" onClick={onRestock}>
            <Plus aria-hidden className="size-4" /> Réapprovisionner
          </Button>
        </footer>
        {edit && (
          <EditBouquetDrawer
            key={edit.id}
            bouquet={edit}
            triggerRef={editTrigger}
            onClose={() => setEdit(null)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
