"use client";

import { Header } from "@/components/shared/Header/Header";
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
import { AlertTriangle, Flower2, Plus, RotateCcw, Search } from "lucide-react";
import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import type { MouseEvent } from "react";
import { toast } from "sonner";
import { BouquetsSkeleton } from "./BouquetsSkeleton";
import { BouquetsTable } from "./BouquetsTable";
import { EditBouquetDrawer } from "./EditBouquetDrawer";

const CreateBouquetFlow = dynamic(
  () =>
    import("./CreateBouquetFlow").then((module) => module.CreateBouquetFlow),
  { ssr: false },
);

const statuses = ["available", "out_of_stock", "on_order", "retired"] as const;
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
  const createTrigger = useRef<HTMLButtonElement>(null);
  const [edit, setEdit] = useState<Bouquet | null>(null);
  const editTrigger = useRef<HTMLButtonElement>(null);
  const [target, setTarget] = useState<Bouquet | null>(null);
  const [actionError, setActionError] = useState("");
  const locked = useRef(false);
  const search = useDebounce(filters.search.trim(), 350);
  const query = useBouquets({ ...filters, search }, page);
  const activate = useActivateBouquet();
  const remove = useDeleteBouquet();
  const changing = activate.isPending || remove.isPending;
  const isActivation = target?.status === "retired";
  const title = isActivation
    ? "Remettre le bouquet en vente"
    : "Retirer le bouquet de la vente";
  const hasFilters = Boolean(
    filters.search ||
    filters.status ||
    filters.sortBy !== DEFAULT_BOUQUET_FILTERS.sortBy ||
    filters.order !== DEFAULT_BOUQUET_FILTERS.order,
  );

  function openEdit(bouquet: Bouquet, trigger: HTMLButtonElement) {
    editTrigger.current = trigger;
    setEdit(bouquet);
  }

  function openCreate(event: MouseEvent<HTMLButtonElement>) {
    createTrigger.current = event.currentTarget;
    setCreateOpen(true);
  }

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
        isActivation ? "Bouquet remis en vente" : "Bouquet retiré de la vente",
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
    <>
      <Header
        title="Bouquets"
        actions={
          <div className="fixed inset-x-0 bottom-0 border-t bg-card px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:static lg:border-0 lg:bg-transparent lg:p-0">
            <Button
              type="button"
              className="min-h-11 w-full rounded-full lg:w-auto"
              onClick={openCreate}
            >
              <Plus aria-hidden className="size-4" /> Nouveau bouquet
            </Button>
          </div>
        }
      />
      <main className="min-w-0 space-y-3 bg-herbier-canvas px-4 pt-2 pb-[calc(5rem+env(safe-area-inset-bottom))] sm:px-6 lg:pb-6">
        <div className="grid gap-2 lg:flex lg:flex-wrap lg:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-2 lg:min-w-48">
            <div className="relative min-w-0 flex-1">
              <Search
                aria-hidden
                className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted-foreground"
              />
              <Input
                aria-label="Rechercher un bouquet"
                placeholder="Nom du bouquet…"
                value={filters.search}
                onChange={(event) =>
                  changeFilters({ search: event.target.value })
                }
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
              className="flex flex-wrap gap-1 rounded-xl bg-secondary-fixed p-1"
            >
              {([undefined, ...statuses] as (BouquetStatus | undefined)[]).map(
                (status) => (
                  <Button
                    type="button"
                    key={status ?? "all"}
                    variant="ghost"
                    className="min-h-11 rounded-lg aria-pressed:border-primary aria-pressed:bg-card aria-pressed:text-primary"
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
                <RotateCcw aria-hidden className="size-4" /> Réinitialiser
              </Button>
            )}
          </div>
        </div>
        {query.isPending ? (
          <BouquetsSkeleton />
        ) : query.isError ? (
          <div className="rounded-3xl border border-dashed p-8 text-center">
            <AlertTriangle
              aria-hidden
              className="mx-auto mb-3 size-8 text-primary"
            />
            <h2 className="font-heading text-xl text-primary">
              Chargement impossible
            </h2>
            <p role="alert" className="mt-1 text-sm text-muted-foreground">
              Impossible de charger les bouquets.
            </p>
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
          <div className="rounded-3xl border border-dashed p-8 text-center">
            {hasFilters ? (
              <Search
                aria-hidden
                className="mx-auto mb-3 size-8 text-primary"
              />
            ) : (
              <Flower2
                aria-hidden
                className="mx-auto mb-3 size-8 text-primary"
              />
            )}
            <h2 className="font-heading text-xl text-primary">
              {hasFilters ? "Aucun résultat" : "Aucun bouquet"}
            </h2>
            <Button
              type="button"
              variant="outline"
              className="mt-3 min-h-11 rounded-full"
              onClick={(event) =>
                page > 1
                  ? setPage(1)
                  : hasFilters
                    ? changeFilters(DEFAULT_BOUQUET_FILTERS)
                    : openCreate(event)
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
            onEdit={openEdit}
            onAvailabilityChange={setTarget}
          />
        )}

        {createOpen && (
          <CreateBouquetFlow
            open
            triggerRef={createTrigger}
            onClose={() => setCreateOpen(false)}
          />
        )}
        {edit && (
          <EditBouquetDrawer
            key={edit.id}
            bouquet={edit}
            triggerRef={editTrigger}
            onClose={() => setEdit(null)}
          />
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
              <DialogTitle className="text-xl text-primary">
                {title}
              </DialogTitle>
              <DialogDescription>
                {isActivation
                  ? `« ${target.name} » sera de nouveau visible sur le site, en rupture si le stock manque.`
                  : `« ${target.name} » disparaîtra du site et ne reviendra pas avec un réassort.`}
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
                      ? "Remettre en vente"
                      : "Retirer de la vente"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </main>
    </>
  );
}
