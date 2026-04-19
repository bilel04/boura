"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatPrice } from "@/lib/format";
import { useInventoryItems, useInventoryStats } from "@/queries/inventory";
import { SortOption } from "@/types/inventory";
import { ChevronDown, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { InventoryFiltersBar } from "./InventoryFiltersBar";
import { InventorySkeleton } from "./InventorySkeleton";
import { InventoryTable } from "./InventoryTable";
import { LowStockAlert } from "./LowStockAlert";
import { LowStockAlertSkeleton } from "./LowStockAlertSkeleton";

export function InventoryView() {
  const [sortBy, setSortBy] = useState<SortOption>("stock_level");
  const [search, setSearch] = useState("");

  // data est PaginatedInventory { data[], total, page, totalPages }
  const { data, isLoading, isFetchingNextPage, hasNextPage, fetchNextPage } =
    useInventoryItems({ sortBy, search });

  const { data: stats, isLoading: isLoadingStats } = useInventoryStats();

  const items = useMemo(
    () => data?.pages.flatMap((page) => page.data) ?? [],
    [data],
  );

  const lastPage = data?.pages.at(-1);
  const total = lastPage?.total ?? 0;
  const totalPages = lastPage?.totalPages ?? 1;
  const currentPage = lastPage?.page ?? 1;

  function handleViewCritical() {
    setSortBy("stock_level");
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Page header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            Stock &amp; Actifs Botaniques
          </h1>
          <p className="mt-1 text-sm text-gray-500 max-w-xl">
            Gérez vos tiges fraîches et emballages délicats avec une précision
            de conservatoire.
          </p>
        </div>
        {stats && (
          <div className="text-right">
            <p className="text-xs font-semibold uppercase tracking-widest text-gray-400">
              Valeur totale de stock disponible
            </p>
            <p className="text-3xl font-bold text-[#2d5f3f]">
              {formatPrice(stats.totalValue)}
            </p>
          </div>
        )}
      </div>

      {/* Low stock alert */}
      {isLoadingStats ? (
        <LowStockAlertSkeleton />
      ) : (
        <LowStockAlert
          count={stats?.lowStockCount ?? 0}
          onViewCritical={handleViewCritical}
        />
      )}

      {/* Search bar */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <Input
          placeholder="Rechercher un article..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Filters */}
      <InventoryFiltersBar sortBy={sortBy} onSortChange={setSortBy} />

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
            className="gap-2 text-sm text-gray-600 hover:text-[#2d5f3f] disabled:opacity-50"
          >
            <ChevronDown className="h-4 w-4" />
            {isFetchingNextPage
              ? "Chargement..."
              : "Charger plus d'articles botaniques"}
          </Button>
        </div>
      )}
    </div>
  );
}
