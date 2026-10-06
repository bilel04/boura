"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDebounce } from "@/hooks/useDebounce";
import {
  useActivateBouquet,
  useBouquets,
  useDeleteBouquet,
} from "@/queries/bouquets";
import {
  DEFAULT_BOUQUET_FILTERS,
  type Bouquet,
  type BouquetFilters,
  type BouquetStatus,
} from "@/types/bouquet";
import { Filter, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";
import { BouquetsSkeleton } from "./BouquetsSkeleton";
import { BouquetsTable } from "./BouquetsTable";
import { EditBouquetDrawer } from "./EditBouquetDrawer";
import dynamic from "next/dynamic";

const CreateBouquetFlow = dynamic(
  () => import("./CreateBouquetFlow").then((mod) => mod.CreateBouquetFlow ),
  {
    ssr: false,
  },
);

const STATUS_OPTIONS: { value: BouquetStatus | "all"; label: string }[] = [
  { value: "all", label: "Statut : Tous" },
  { value: "available", label: "Disponible" },
  { value: "on_order", label: "Sur commande" },
  { value: "out_of_stock", label: "Rupture" },
];

const SORT_OPTIONS = [
  { value: "created_at:DESC", label: "Plus récent" },
  { value: "created_at:ASC", label: "Plus ancien" },
  { value: "price:ASC", label: "Prix croissant" },
  { value: "price:DESC", label: "Prix décroissant" },
  { value: "name:ASC", label: "Nom A→Z" },
  { value: "name:DESC", label: "Nom Z→A" },
];

export function BouquetsView() {
  const [filters, setFilters] = useState<BouquetFilters>(
    DEFAULT_BOUQUET_FILTERS,
  );
  const [page, setPage] = useState(1);
  const [activatingId, setActivatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const debouncedSearch = useDebounce(filters.search, 350);
  const queryFilters = { ...filters, search: debouncedSearch };

  const { data, isLoading } = useBouquets(queryFilters, page);
  const activateMutation = useActivateBouquet();
  const deleteMutation = useDeleteBouquet();
   const [createOpen, setCreateOpen] = useState(false);
  const [editBouquet, setEditBouquet] = useState<Bouquet | null>(null);

  function handleActivate(bouquet: Bouquet) {
    setActivatingId(bouquet.id);
    activateMutation.mutate(bouquet.id, {
      onSettled: () => setActivatingId(null),
    });
  }

  function handleDelete(bouquet: Bouquet) {
    setDeletingId(bouquet.id);
    deleteMutation.mutate(bouquet.id, {
      onSettled: () => setDeletingId(null),
    });
  }

  function handleFilters(patch: Partial<BouquetFilters>) {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  }

  const bouquets = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;

  return (
    <>
      <div className="flex flex-col gap-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Gestion des Bouquets
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Gérez votre catalogue floral et suivez vos stocks en temps réel.
            </p>
          </div>
        </div>
        <div>
          <Button className="bg-[var(--primary-container)] hover:bg-[var(--primary)] text-white gap-2 md:w-auto" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Nouveau bouquet
          </Button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Rechercher par nom ou SKU..."
            value={filters.search}
            onChange={(e) => handleFilters({ search: e.target.value })}
            className="pl-9 h-10 text-sm w-full"
          />
        </div>

        {/* Filters bar */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Status */}
          <Select
            value={filters.status ?? "all"}
            onValueChange={(v) =>
              handleFilters({
                status: v === "all" ? undefined : (v as BouquetStatus),
              })
            }
          >
            <SelectTrigger className="h-9 gap-1.5 text-sm border-gray-200 w-auto">
              <Filter className="h-3.5 w-3.5 text-gray-400" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Sort */}
          <Select
            value={`${filters.sortBy}:${filters.order}`}
            onValueChange={(v) => {
              const idx = v.lastIndexOf(":");
              handleFilters({
                sortBy: v.slice(0, idx) as BouquetFilters["sortBy"],
                order: v.slice(idx + 1) as "ASC" | "DESC",
              });
            }}
          >
            <SelectTrigger className="h-9 gap-1.5 text-sm border-gray-200 w-auto">
              <SlidersHorizontal className="h-3.5 w-3.5 text-gray-400" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Reset */}
          {(filters.status || filters.search) && (
            <Button
              variant="outline"
              onClick={() => {
                setFilters(DEFAULT_BOUQUET_FILTERS);
                setPage(1);
              }}
              className="flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm text-gray-600 hover:text-gray-600 transition-colors"
            >
              <X className="h-3.5 w-3.5" />
              Réinitialiser
              <Badge
                variant="destructive"
                className="h-4 min-w-4 px-1 text-[10px] rounded-full"
              >
                {(filters.status ? 1 : 0) + (filters.search ? 1 : 0)}
              </Badge>
            </Button>
          )}
        </div>

        {/* Table */}
        {isLoading ? (
          <BouquetsSkeleton />
        ) : (
          <BouquetsTable
            bouquets={bouquets}
            total={total}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            onActivate={handleActivate}
            activatingId={activatingId}
            onEdit={setEditBouquet}
            onDelete={handleDelete}
            deletingId={deletingId}
          />
        )}
      </div>

      <CreateBouquetFlow
        open={createOpen}
        onClose={() => setCreateOpen(false)}
      />

      <EditBouquetDrawer
        bouquet={editBouquet}
        onClose={() => setEditBouquet(null)}
      />
    </>
  );
}
