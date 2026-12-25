"use client";

import { Header } from "@/components/shared/Header/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatPrice } from "@/lib/format";
import { useInventoryItems, useInventoryStats } from "@/queries/inventory";
import type { InventoryFilters } from "@/types/inventory";
import { countActiveFilters, DEFAULT_FILTERS } from "@/types/inventory";
import { ChevronDown, Plus, Search, TriangleAlert } from "lucide-react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { InventoryFiltersBar } from "./InventoryFiltersBar";
import { Skeleton } from "@/components/ui/skeleton";
import { InventorySkeleton } from "./InventorySkeleton";
import { InventoryTable } from "./InventoryTable";
import { UnitsDialog } from "./UnitsDialog";

const CreateInventoryDrawer = dynamic(
  () =>
    import("./CreateInventoryDrawer").then((mod) => mod.CreateInventoryDrawer),
  {
    ssr: false,
  },
);

export function InventoryView() {
  const params = useSearchParams();
  const search = params.get("search")?.trim() ?? "";
  const lowStock = params.get("lowStock") === "true";
  return (
    <InventoryContent
      key={JSON.stringify([search, lowStock])}
      initialSearch={search}
      initialLowStock={lowStock}
    />
  );
}

function InventoryContent({
  initialSearch,
  initialLowStock,
}: {
  initialSearch: string;
  initialLowStock: boolean;
}) {
  const [filters, setFilters] = useState<InventoryFilters>({
    ...DEFAULT_FILTERS,
    search: initialSearch,
    ...(initialLowStock && { lowStock: true, available: true }),
  });
  const [createOpen, setCreateOpen] = useState(false);
  const [unitsOpen, setUnitsOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(initialLowStock);
  const products = useInventoryItems(filters);
  const stats = useInventoryStats();
  const items = useMemo(
    () => products.data?.pages.flatMap((page) => page.data) ?? [],
    [products.data],
  );
  const total = products.data?.pages[0]?.total ?? 0;
  const hasFilters = Boolean(filters.search) || countActiveFilters(filters) > 0;

  return (
    <>
      <Header
        title="Produits"
        actions={
          <div className="fixed inset-x-0 bottom-0 flex gap-2 border-t bg-card px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:static lg:border-0 lg:bg-transparent lg:p-0">
            <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => setUnitsOpen(true)}>
              Unités
            </Button>
            <Button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="min-h-11 flex-1 rounded-full lg:flex-none"
            >
              <Plus aria-hidden className="size-4" /> Nouveau produit
            </Button>
          </div>
        }
      />
      <main className="min-w-0 space-y-3 bg-herbier-canvas px-4 pt-2 pb-[calc(5rem+env(safe-area-inset-bottom))] sm:px-6 lg:pb-6">
        {stats.isPending && <Skeleton className="h-24 rounded-xl" />}
        {stats.isError && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4">
            <p role="alert">Les indicateurs de stock sont indisponibles.</p>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => stats.refetch()}
            >
              Réessayer
            </Button>
          </div>
        )}
        {stats.data && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border bg-card p-4">
              <p className="text-sm text-muted-foreground">
                Valeur totale du stock disponible
              </p>
              <p className="font-heading text-2xl text-primary">
                {formatPrice(stats.data.totalValue)}
              </p>
            </div>
            {stats.data.lowStockCount > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-x-3 rounded-xl border border-amber-300 bg-amber-100 p-4 text-amber-950">
                <p className="flex items-center gap-2 font-semibold">
                  <TriangleAlert aria-hidden className="size-4 shrink-0" />
                  Stock faible · {stats.data.lowStockCount} produit
                  {stats.data.lowStockCount > 1 ? "s" : ""}
                </p>
                <Button
                  variant="link"
                  className="min-h-11 px-0 text-amber-950"
                  onClick={() => {
                    setFilters({
                      ...DEFAULT_FILTERS,
                      lowStock: true,
                      available: true,
                    });
                    setShowFilters(true);
                  }}
                >
                  Voir les alertes
                </Button>
              </div>
            )}
          </div>
        )}
        <InventoryFiltersBar
          filters={filters}
          onChange={setFilters}
          showFilters={showFilters}
          searchControl={
            <div className="flex min-w-0 flex-1 gap-2 lg:min-w-48">
              <div className="relative min-w-0 flex-1 ">
                <Search
                  aria-hidden
                  className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted-foreground"
                />
                <Input
                  aria-label="Rechercher un produit"
                  placeholder="Rechercher un produit…"
                  value={filters.search}
                  onChange={(event) =>
                    setFilters((current) => ({
                      ...current,
                      search: event.target.value,
                    }))
                  }
                  className="min-h-11 border-herbier-field pl-9"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                aria-expanded={showFilters}
                onClick={() => setShowFilters((visible) => !visible)}
                className="min-h-11 rounded-full sm:hidden"
              >
                Filtres
              </Button>
            </div>
          }
        />
        {products.isPending ? (
          <InventorySkeleton />
        ) : products.isError && items.length === 0 ? (
          <div className="rounded-xl border bg-card p-6 text-center">
            <p role="alert">Impossible de charger les produits.</p>
            <Button
              variant="outline"
              className="mt-3 min-h-11 rounded-full"
              onClick={() => products.refetch()}
            >
              Réessayer
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-xl border bg-card p-8 text-center">
            <h2 className="font-heading text-xl">
              {hasFilters ? "Aucun résultat" : "Aucun produit"}
            </h2>
            <Button
              variant="outline"
              className="mt-3 min-h-11 rounded-full"
              onClick={() =>
                hasFilters ? setFilters(DEFAULT_FILTERS) : setCreateOpen(true)
              }
            >
              {hasFilters ? "Réinitialiser les filtres" : "Nouveau produit"}
            </Button>
          </div>
        ) : (
          <>
            <InventoryTable items={items} total={total} />
            {products.isFetchNextPageError && (
              <p role="alert" className="text-destructive">
                Impossible de charger la page suivante.
              </p>
            )}
            {products.hasNextPage && (
              <Button
                variant="outline"
                className="min-h-11 rounded-full"
                disabled={products.isFetchingNextPage}
                onClick={() => products.fetchNextPage()}
              >
                <ChevronDown aria-hidden className="size-4" />
                {products.isFetchingNextPage
                  ? "Chargement…"
                  : products.isFetchNextPageError
                    ? "Réessayer"
                    : "Charger plus de produits"}
              </Button>
            )}
          </>
        )}
        {unitsOpen && <UnitsDialog open onClose={() => setUnitsOpen(false)} />}
        {createOpen && (
          <CreateInventoryDrawer open onClose={() => setCreateOpen(false)} />
        )}
      </main>
    </>
  );
}
