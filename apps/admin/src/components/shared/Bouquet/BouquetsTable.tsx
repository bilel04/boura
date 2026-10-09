"use client";

import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatPrice } from "@/lib/format";
import {
  Bouquet,
  BOUQUET_STATUS_CONFIG,
  PAGE_SIZE_BOUQUET,
} from "@/types/bouquet";
import { Loader2, Pencil, Trash2, Zap } from "lucide-react";
import Image from "next/image";
import { BouquetStatusBadge } from "./BouquetStatusBadge";

interface BouquetsTableProps {
  readonly bouquets: Bouquet[];
  readonly total: number;
  readonly page: number;
  readonly totalPages: number;
  readonly onPageChange: (page: number) => void;
  readonly onActivate: (bouquet: Bouquet) => void;
  readonly activatingId: string | null;
  readonly onEdit: (bouquet: Bouquet) => void;
  readonly onDelete: (bouquet: Bouquet) => void;
  readonly deletingId: string | null;
}

export function BouquetsTable({
  bouquets,
  total,
  page,
  totalPages,
  onPageChange,
  onActivate,
  activatingId,
  onEdit,
  onDelete,
  deletingId,
}: BouquetsTableProps) {
  if (bouquets.length === 0) {
    return (
      <div
        className="rounded-xl border bg-white py-16 text-center text-sm text-gray-400"
        style={{ animation: "fade-in-scale 0.3s ease both" }}
      >
        Aucun bouquet trouvé
      </div>
    );
  }

  return (
    <div
      className="rounded-xl border bg-white overflow-hidden"
      style={{ animation: "fade-in-scale 0.25s ease both" }}
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-gray-50 hover:bg-gray-50">
              <TableHead className="text-xs font-semibold uppercase tracking-widest text-gray-500 w-[8%]">
                Miniature
              </TableHead>
              <TableHead className="text-xs font-semibold uppercase tracking-widest text-gray-500 w-[22%]">
                Nom du bouquet
              </TableHead>
              <TableHead className="text-xs font-semibold uppercase tracking-widest text-gray-500 w-[14%]">
                Catégorie
              </TableHead>
              <TableHead className="text-xs font-semibold uppercase tracking-widest text-gray-500 w-[24%]">
                Composition
              </TableHead>
              <TableHead className="text-xs font-semibold uppercase tracking-widest text-gray-500 w-[12%]">
                Prix de vente
              </TableHead>
              <TableHead className="text-xs font-semibold uppercase tracking-widest text-gray-500 w-[12%]">
                Disponibilité
              </TableHead>
              <TableHead className="text-xs font-semibold uppercase tracking-widest text-gray-500 w-[8%] text-right">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {bouquets.map((bouquet, index) => (
              <TableRow
                key={bouquet.id}
                className="hover:bg-gray-50/60 transition-colors"
                style={{
                  animation: "fade-in-up 0.35s ease both",
                  animationDelay: `${Math.min(index * 40, 400)}ms`,
                }}
              >
                {/* Miniature */}
                <TableCell>
                  <div className="h-14 w-14 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0">
                    {bouquet.images?.thumbnail || bouquet.images?.main ? (
                      <Image
                        src={bouquet.images.thumbnail ?? bouquet.images.main!}
                        alt={bouquet.name}
                        width={56}
                        height={56}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center text-gray-300 text-xs">
                        —
                      </div>
                    )}
                  </div>
                </TableCell>

                {/* Nom */}
                <TableCell className="max-w-md whitespace-normal">
                  <p className="font-semibold text-gray-900 text-sm">
                    {bouquet.name}
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5 line-clamp-3 break-words">
                    {bouquet.description}
                  </p>
                </TableCell>

                {/* Catégorie */}
                <TableCell>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#fde2e9] text-[#a33058] border border-[#f5b8cb]">
                    {bouquet.category?.name ?? "—"}
                  </span>
                </TableCell>

                {/* Composition */}
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {bouquet.compositions.length === 0 ? (
                      <span className="text-xs text-gray-400">Aucune</span>
                    ) : (
                      bouquet.compositions.slice(0, 3).map((comp) => (
                        <span
                          key={comp.id}
                          className="inline-flex items-center px-2 py-0.5 rounded-md text-xs bg-[#edeaea] text-gray-600"
                        >
                          {comp.product.name}
                          <span className="ml-1 text-gray-400">
                            ×{comp.quantity}
                          </span>
                        </span>
                      ))
                    )}
                    {bouquet.compositions.length > 3 && (
                      <span className="text-xs text-gray-400">
                        +{bouquet.compositions.length - 3}
                      </span>
                    )}
                  </div>
                </TableCell>

                {/* Prix */}
                <TableCell>
                  <span className="text-sm font-semibold text-gray-900">
                    {formatPrice(bouquet.price ?? bouquet.calculatedPrice)}
                  </span>
                  {!bouquet.price && (
                    <p className="text-[10px] text-gray-400 mt-0.5">calculé</p>
                  )}
                  {bouquet.compareAtPrice != null && (
                    <p className="text-[10px] text-gray-400 line-through mt-0.5">
                      {formatPrice(bouquet.compareAtPrice)}
                    </p>
                  )}
                  {bouquet.badge && (
                    <span className="mt-1 inline-block rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                      {bouquet.badge}
                    </span>
                  )}
                </TableCell>

                {/* Statut */}
                <TableCell>
                  <BouquetStatusBadge status={bouquet.status} />
                  {bouquet.sameDayDelivery && (
                    <span className="mt-1 inline-block rounded-full bg-[#eaf1ec] px-2 py-0.5 text-[10px] font-medium text-[#277475]">
                      Jour même
                    </span>
                  )}
                </TableCell>

                {/* Actions */}
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => onActivate(bouquet)}
                      disabled={
                        (bouquet.status === "available" &&
                          bouquet.isFeatured) ||
                        activatingId === bouquet.id
                      }
                      title="Activer le bouquet"
                      className="h-8 w-8 text-amber-400 hover:text-amber-500 disabled:opacity-30"
                    >
                      {activatingId === bouquet.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Zap className="h-4 w-4" />
                      )}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => onEdit(bouquet)}
                      title="Modifier le bouquet"
                      className="h-8 w-8 text-gray-400 hover:text-[#277475]"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => onDelete(bouquet)}
                      disabled={
                        (bouquet.status === "out_of_stock" &&
                          !bouquet.isFeatured) ||
                        deletingId === bouquet.id
                      }
                      title="Désactiver le bouquet"
                      className="h-8 w-8 text-red-400 hover:text-red-500 disabled:opacity-30"
                    >
                      {deletingId === bouquet.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between px-6 py-3 border-t bg-gray-50/50 gap-3">
        <p className="text-xs text-gray-400">
          Affichage de {(page - 1) * PAGE_SIZE_BOUQUET + 1} à{" "}
          {Math.min(page * PAGE_SIZE_BOUQUET, total)} sur {total} bouquet
          {total > 1 ? "s" : ""}
        </p>

        <div className="flex items-center gap-1">
          <Button
            size="icon"
            variant="ghost"
            onClick={() => onPageChange(page - 1)}
            disabled={page === 1}
            className="h-8 w-8 text-gray-500 disabled:opacity-30"
          >
            ‹
          </Button>

          {Array.from({ length: totalPages }, (_, i) => i + 1)
            .filter(
              (p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1,
            )
            .reduce<(number | { ellipsisAfter: number })[]>(
              (acc, p, idx, arr) => {
                if (idx > 0 && p - arr[idx - 1] > 1)
                  acc.push({ ellipsisAfter: arr[idx - 1] });
                acc.push(p);
                return acc;
              },
              [],
            )
            .map((p) =>
              typeof p === "object" ? (
                <span
                  key={`ellipsis-after-${p.ellipsisAfter}`}
                  className="px-1 text-xs text-gray-400"
                >
                  …
                </span>
              ) : (
                <Button
                  key={p}
                  size="icon"
                  variant={page === p ? "default" : "ghost"}
                  onClick={() => onPageChange(p)}
                  className={
                    page === p
                      ? "h-8 w-8 bg-[#277475] hover:bg-[#234d32] text-white text-xs"
                      : "h-8 w-8 text-gray-600 text-xs"
                  }
                >
                  {p}
                </Button>
              ),
            )}

          <Button
            size="icon"
            variant="ghost"
            onClick={() => onPageChange(page + 1)}
            disabled={page === totalPages}
            className="h-8 w-8 text-gray-500 disabled:opacity-30"
          >
            ›
          </Button>
        </div>
      </div>
    </div>
  );
}
