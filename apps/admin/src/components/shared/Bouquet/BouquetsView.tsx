"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useDebounce } from "@/hooks/useDebounce";
import {
  useActivateBouquet,
  useBouquets,
  useDeleteBouquet,
} from "@/queries/bouquets";
import {
  BOUQUET_STATUS_CONFIG,
  DEFAULT_BOUQUET_FILTERS,
} from "@/types/bouquet";
import type { Bouquet, BouquetFilters, BouquetStatus } from "@/types/bouquet";
import { Plus, Search } from "lucide-react";
import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { BouquetsSkeleton } from "./BouquetsSkeleton";
import { BouquetsTable } from "./BouquetsTable";
import { EditBouquetDrawer } from "./EditBouquetDrawer";

const CreateBouquetFlow = dynamic(
  () =>
    import("./CreateBouquetFlow").then((module) => module.CreateBouquetFlow),
  { ssr: false },
);

const statuses = ["available", "out_of_stock", "on_order"] as const;
const sorts = [
  ["created_at:DESC", "Plus récent"],
  ["created_at:ASC", "Plus ancien"],
  ["price:ASC", "Prix croissant"],
  ["price:DESC", "Prix décroissant"],
  ["name:ASC", "Nom A à Z"],
  ["name:DESC", "Nom Z à A"],
];

export function BouquetsView() {
  const [filters, setFilters] = useState<BouquetFilters>(
    DEFAULT_BOUQUET_FILTERS,
  );
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [edit, setEdit] = useState<Bouquet | null>(null);
  const [target, setTarget] = useState<Bouquet | null>(null);
  const [actionError, setActionError] = useState("");
  const locked = useRef(false);
  const search = useDebounce(filters.search.trim(), 350);
  const query = useBouquets({ ...filters, search }, page);
  const activate = useActivateBouquet();
  const remove = useDeleteBouquet();
  const changing = activate.isPending || remove.isPending;
  const isActivation = target?.status === "out_of_stock";
  const title = isActivation
    ? "Rendre le bouquet disponible"
    : "Mettre le bouquet en rupture";
  const hasFilters = Boolean(
    filters.search ||
    filters.status ||
    filters.sortBy !== DEFAULT_BOUQUET_FILTERS.sortBy ||
    filters.order !== DEFAULT_BOUQUET_FILTERS.order,
  );

  function changeFilters(patch: Partial<BouquetFilters>) {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(1);
  }

  function closeConfirmation() {
    if (!locked.current) {
      setTarget(null);
      setActionError("");
    }
  }

  async function confirmAvailability() {
    if (!target || locked.current) return;
    locked.current = true;
    setActionError("");
    try {
      if (isActivation) {
        await activate.mutateAsync(target.id);
      } else {
        await remove.mutateAsync(target.id);
      }
      toast.success(
        isActivation ? "Bouquet disponible" : "Bouquet mis en rupture",
      );
      setTarget(null);
      if (filters.status) setPage(1);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "La disponibilité n’a pas pu être modifiée.",
      );
    } finally {
      locked.current = false;
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-3xl text-primary">Bouquets</h1>
        <Button
          className="min-h-11 rounded-full"
          onClick={() => setCreateOpen(true)}
        >
          <Plus aria-hidden className="size-4" /> Nouveau bouquet
        </Button>
      </header>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-sm">
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted-foreground"
          />
          <Input
            aria-label="Rechercher un bouquet"
            placeholder="Rechercher un bouquet…"
            value={filters.search}
            onChange={(event) => changeFilters({ search: event.target.value })}
            className="min-h-11 border-herbier-field pl-9"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          aria-expanded={showFilters}
          className="min-h-11 rounded-full sm:hidden"
          onClick={() => setShowFilters((value) => !value)}
        >
          Filtres
        </Button>
      </div>
      <div
        className={
          showFilters
            ? "flex flex-wrap items-center gap-2"
            : "hidden flex-wrap items-center gap-2 sm:flex"
        }
      >
        <div
          role="group"
          aria-label="Disponibilité des bouquets"
          className="flex flex-wrap gap-2"
        >
          {([undefined, ...statuses] as (BouquetStatus | undefined)[]).map(
            (status) => (
              <Button
                type="button"
                key={status ?? "all"}
                variant={filters.status === status ? "default" : "outline"}
                className="min-h-11 rounded-full"
                aria-pressed={filters.status === status}
                onClick={() => changeFilters({ status })}
              >
                {status ? BOUQUET_STATUS_CONFIG[status].label : "Tous"}
              </Button>
            ),
          )}
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          Tri
          <select
            value={`${filters.sortBy}:${filters.order}`}
            className="min-h-11 rounded-lg border border-herbier-field bg-background px-2"
            onChange={(event) => {
              const [sortBy, order] = event.target.value.split(":") as [
                BouquetFilters["sortBy"],
                BouquetFilters["order"],
              ];
              changeFilters({ sortBy, order });
            }}
          >
            {sorts.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {hasFilters && (
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 rounded-full"
            onClick={() => changeFilters(DEFAULT_BOUQUET_FILTERS)}
          >
            Réinitialiser
          </Button>
        )}
      </div>

      {query.isPending ? (
        <BouquetsSkeleton />
      ) : query.isError ? (
        <div className="rounded-xl border bg-card p-8 text-center">
          <p role="alert">Impossible de charger les bouquets.</p>
          <Button
            type="button"
            variant="outline"
            className="mt-3 min-h-11 rounded-full"
            onClick={() => query.refetch()}
          >
            Réessayer
          </Button>
        </div>
      ) : query.data.data.length === 0 ? (
        <div className="rounded-xl border bg-card p-8 text-center">
          <h2 className="font-heading text-xl">
            {hasFilters ? "Aucun résultat" : "Aucun bouquet"}
          </h2>
          <Button
            type="button"
            variant="outline"
            className="mt-3 min-h-11 rounded-full"
            onClick={() =>
              page > 1
                ? setPage(1)
                : hasFilters
                  ? changeFilters(DEFAULT_BOUQUET_FILTERS)
                  : setCreateOpen(true)
            }
          >
            {page > 1
              ? "Revenir à la première page"
              : hasFilters
                ? "Réinitialiser les filtres"
                : "Créer un bouquet"}
          </Button>
        </div>
      ) : (
        <BouquetsTable
          bouquets={query.data.data}
          total={query.data.total}
          page={query.data.page}
          totalPages={query.data.totalPages}
          onPageChange={setPage}
          onEdit={setEdit}
          onAvailabilityChange={setTarget}
        />
      )}

      {createOpen && (
        <CreateBouquetFlow open onClose={() => setCreateOpen(false)} />
      )}
      {edit && (
        <EditBouquetDrawer bouquet={edit} onClose={() => setEdit(null)} />
      )}
      {target && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) closeConfirmation();
          }}
        >
          <DialogContent
            showCloseButton={false}
            className="bg-herbier-canvas p-5 sm:max-w-md"
          >
            <DialogTitle className="text-xl text-primary">{title}</DialogTitle>
            <DialogDescription>
              {isActivation
                ? `« ${target.name} » sera de nouveau proposé à la commande.`
                : `« ${target.name} » sera affiché en rupture et retiré de la mise en avant.`}
            </DialogDescription>
            {actionError && (
              <p role="alert" className="text-destructive">
                {actionError}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                className="min-h-11 rounded-full"
                disabled={changing}
                onClick={closeConfirmation}
              >
                Annuler
              </Button>
              <Button
                type="button"
                variant={isActivation ? "default" : "destructive"}
                className="min-h-11 rounded-full"
                disabled={changing}
                onClick={confirmAvailability}
              >
                {changing
                  ? "Enregistrement…"
                  : isActivation
                    ? "Rendre disponible"
                    : "Mettre en rupture"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
