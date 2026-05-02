"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatPrice } from "@/lib/format";
import { useInventoryItems, useInventoryStats } from "@/queries/inventory";
import { DEFAULT_FILTERS, InventoryFilters } from "@/types/inventory";
import { ChevronDown, Plus, Search } from "lucide-react";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { InventoryFiltersBar } from "./InventoryFiltersBar";
import { InventorySkeleton } from "./InventorySkeleton";
import { InventoryTable } from "./InventoryTable";
import { LowStockAlert } from "./LowStockAlert";
import { LowStockAlertSkeleton } from "./LowStockAlertSkeleton";

const CreateInventoryDrawer = dynamic(
  () =>
    import("./CreateInventoryDrawer").then((mod) => mod.CreateInventoryDrawer),
  {
    ssr: false,
  },
);

export function InventoryView() {
  const [filters, setFilters] = useState<InventoryFilters>(DEFAULT_FILTERS);
  const [createOpen, setCreateOpen] = useState(false);

  const { data, isLoading, isFetchingNextPage, hasNextPage, fetchNextPage } =
    useInventoryItems(filters);

  const { data: stats, isLoading: isLoadingStats } = useInventoryStats();

  const items = useMemo(
    () => data?.pages.flatMap((page) => page.data) ?? [],
    [data],
  );

  const lastPage = data?.pages.at(-1);
  const total = lastPage?.total ?? 0;
  const totalPages = lastPage?.totalPages ?? 1;
  const currentPage = lastPage?.page ?? 1;

  function handleFiltersChange(next: InventoryFilters) {
    setFilters(next);
  }

  return (
    <>
      <div className="flex flex-col gap-6">
        {/* Page header */}
        {/* TOP SECTION */}
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          {/* LEFT */}
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Stock &amp; Actifs Botaniques
            </h1>
            <p className="mt-1 text-sm text-gray-500 max-w-xl">
              Gérez vos tiges fraîches et emballages délicats avec une précision
              de conservatoire.
            </p>
          </div>

          {/* RIGHT */}
          {stats && (
            <div className="md:text-right">
              <p className="text-xs font-semibold uppercase tracking-widest text-gray-400">
                Valeur totale de stock disponible
              </p>
              <p className="text-3xl font-bold text-[#277475]">
                {formatPrice(stats.totalValue)}
              </p>
            </div>
          )}
        </div>

        {/* BUTTON */}
        <div>
          <Button
            onClick={() => setCreateOpen(true)}
            className="bg-[var(--primary-container)] hover:bg-[var(--primary)] text-white gap-2  md:w-auto"
          >
            <Plus className="h-4 w-4" />
            Nouveau produit
          </Button>
        </div>

        {/* Low stock alert */}
        {isLoadingStats ? (
          <LowStockAlertSkeleton />
        ) : (
          <LowStockAlert
            count={stats?.lowStockCount ?? 0}
            onViewCritical={() =>
              setFilters((f) => ({
                ...f,
                lowStock: true,
                sortBy: "stock_level",
                order: "ASC",
              }))
            }
          />
        )}

        {/* Search bar */}
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Rechercher un article..."
            value={filters.search}
            onChange={(e) =>
              setFilters((f) => ({ ...f, search: e.target.value }))
            }
            className="pl-9"
          />
        </div>

        {/* Filters */}
        <InventoryFiltersBar filters={filters} onChange={handleFiltersChange} />

        {/* Table */}
        {isLoading ? (
          <InventorySkeleton />
        ) : (
          <>
            <InventoryTable items={items} />
            {total > 0 && (
              <p className="text-xs text-center text-gray-400">
                {total} article{total > 1 ? "s" : ""} au total
                {totalPages > 1 && ` — page ${currentPage} / ${totalPages}`}
              </p>
            )}
          </>
        )}

        {/* Load more — déclenche la page suivante côté serveur */}
        {hasNextPage && (
          <div className="flex justify-center">
            <Button
              variant="ghost"
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
              className="gap-2 text-sm text-gray-600 hover:text-[#277475] disabled:opacity-50"
            >
              <ChevronDown className="h-4 w-4" />
              {isFetchingNextPage
                ? "Chargement..."
                : "Charger plus d'articles botaniques"}
            </Button>
          </div>
        )}
      </div>
      {/* Drawer création */}
      <CreateInventoryDrawer
        open={createOpen}
        onClose={() => setCreateOpen(false)}
      />
    </>
  );
}
