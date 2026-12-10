"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatPrice } from "@/lib/format";
import { useInventoryItems, useInventoryStats } from "@/queries/inventory";
import type { InventoryFilters } from "@/types/inventory";
import { countActiveFilters, DEFAULT_FILTERS } from "@/types/inventory";
import { ChevronDown, Plus, Search } from "lucide-react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { InventoryFiltersBar } from "./InventoryFiltersBar";
import { Skeleton } from "@/components/ui/skeleton";
import { InventorySkeleton } from "./InventorySkeleton";
import { InventoryTable } from "./InventoryTable";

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
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-3xl text-primary">Produits</h1>
        <Button
          onClick={() => setCreateOpen(true)}
          className="min-h-11 rounded-full"
        >
          <Plus aria-hidden className="size-4" /> Nouveau produit
        </Button>
      </header>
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
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-4">
              <p className="font-medium">
                {stats.data.lowStockCount} produit
                {stats.data.lowStockCount > 1 ? "s" : ""} au seuil d’alerte ou
                en rupture
              </p>
              <Button
                variant="outline"
                className="min-h-11 rounded-full"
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
      <div className="grid gap-3">
        <div className="flex flex-wrap gap-2">
          <div className="relative min-w-0 flex-1 sm:max-w-sm">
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
        <div className={showFilters ? "block" : "hidden sm:block"}>
          <InventoryFiltersBar filters={filters} onChange={setFilters} />
        </div>
      </div>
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
          <InventoryTable items={items} />
          <p className="text-sm text-muted-foreground">
            {total} produit{total > 1 ? "s" : ""}
          </p>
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
      {createOpen && (
        <CreateInventoryDrawer open onClose={() => setCreateOpen(false)} />
      )}
    </div>
  );
}
