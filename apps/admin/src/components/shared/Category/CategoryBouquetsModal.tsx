"use client";

import Image from "next/image";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatPrice } from "@/lib/format";
import { useCategoryBouquets } from "@/queries/categories";
import type { Category } from "@/types/category";
import { BouquetStatusBadge } from "../Bouquet/BouquetStatusBadge";

export function CategoryBouquetsModal({
  category,
  onClose,
}: {
  category: Category;
  onClose: () => void;
}) {
  const query = useCategoryBouquets(category.id, true);

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="max-h-[92dvh] overflow-y-auto bg-herbier-canvas p-5 sm:max-w-lg"
      >
        <header className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-2">
            <DialogTitle className="font-heading text-xl text-primary">
              Bouquets · {category.name}
            </DialogTitle>
            <DialogDescription>
              Bouquets rattachés à cette catégorie
            </DialogDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 rounded-full"
            onClick={onClose}
          >
            Fermer
          </Button>
        </header>
        {query.isPending ? (
          <p role="status">Chargement des bouquets…</p>
        ) : query.isError ? (
          <div>
            <p role="alert">Impossible de charger les bouquets liés.</p>
            <Button
              type="button"
              variant="outline"
              className="mt-3 min-h-11 rounded-full"
              onClick={() => query.refetch()}
            >
              Réessayer
            </Button>
          </div>
        ) : query.data.length === 0 ? (
          <p>Aucun bouquet lié.</p>
        ) : (
          <ul
            aria-label="Bouquets liés"
            className="divide-y rounded-xl border bg-card px-4"
          >
            {query.data.map((bouquet) => (
              <li
                key={bouquet.id}
                className="flex flex-wrap items-center gap-2 py-3"
              >
                {bouquet.thumbnailUrl && (
                  <Image
                    src={bouquet.thumbnailUrl}
                    alt=""
                    width={44}
                    height={44}
                    className="size-11 shrink-0 rounded-lg object-cover"
                  />
                )}
                <span className="min-w-0 flex-1 break-words font-medium">
                  {bouquet.name}
                </span>
                <BouquetStatusBadge status={bouquet.status} />
                <span className="shrink-0 tabular-nums">
                  {bouquet.price == null
                    ? "Prix à renseigner"
                    : formatPrice(bouquet.price)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
