"use client";

import Image from "next/image";
import { Loader2, Package, Tag } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCategoryBouquets } from "@/queries/categories";
import {
  BOUQUET_STATUS_CONFIG,
  type BouquetSummary,
  type Category,
} from "@/types/category";

interface CategoryBouquetsModalProps {
  readonly category: Category | null;
  readonly onClose: () => void;
}

function BouquetRow({ bouquet }: { readonly bouquet: BouquetSummary }) {
  const cfg = BOUQUET_STATUS_CONFIG[bouquet.status];
  return (
    <div className="flex items-center gap-3 px-4 py-3 border-b last:border-0 hover:bg-gray-50 transition-colors">
      {/* Thumbnail */}
      <div className="relative h-10 w-10 flex-shrink-0 rounded-md overflow-hidden bg-gradient-to-br from-teal-50 to-teal-100">
        {bouquet.thumbnailUrl ? (
          <Image
            src={bouquet.thumbnailUrl}
            alt={bouquet.name}
            fill
            className="object-cover"
            sizes="40px"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Package className="h-4 w-4 text-teal-300" />
          </div>
        )}
      </div>

      <p className="flex-1 min-w-0 text-sm font-medium text-gray-900 truncate">
        {bouquet.name}
      </p>
      <span
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium flex-shrink-0 ${cfg.bgColor} ${cfg.textColor}`}
      >
        {cfg.label}
      </span>
      <span className="w-16 text-right text-sm font-semibold text-gray-700 flex-shrink-0">
        {bouquet.price != null ? `${bouquet.price.toFixed(2)} €` : "—"}
      </span>
    </div>
  );
}

export function CategoryBouquetsModal({
  category,
  onClose,
}: CategoryBouquetsModalProps) {
  const isOpen = Boolean(category);
  const { data: bouquets, isLoading } = useCategoryBouquets(
    category?.id ?? "",
    isOpen,
  );

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-teal-600" />
            {category?.name}
            <span className="font-normal text-gray-400">— Bouquets liés</span>
          </DialogTitle>
        </DialogHeader>

        <div className="mt-1">
          {isLoading ? (
            <div className="flex justify-center items-center py-14">
              <Loader2 className="h-6 w-6 animate-spin text-gray-300" />
            </div>
          ) : !bouquets || bouquets.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <div className="rounded-full bg-gray-100 p-3 mb-3">
                <Package className="h-6 w-6 text-gray-400" />
              </div>
              <p className="text-sm font-medium text-gray-600">
                Aucun bouquet lié
              </p>
              <p className="mt-1 text-xs text-gray-400">
                Cette catégorie ne contient aucun bouquet pour l&apos;instant.
              </p>
            </div>
          ) : (
            <div className="rounded-lg border overflow-hidden">
              <div className="flex items-center gap-3 px-4 py-2 bg-gray-50 border-b">
                <div className="w-10 flex-shrink-0" />
                <span className="flex-1 text-xs font-semibold uppercase tracking-wider text-gray-400">
                  Bouquet
                </span>
                <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                  Statut
                </span>
                <span className="w-16 text-right text-xs font-semibold uppercase tracking-wider text-gray-400">
                  Prix
                </span>
              </div>
              {bouquets.map((bouquet) => (
                <BouquetRow key={bouquet.id} bouquet={bouquet} />
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
