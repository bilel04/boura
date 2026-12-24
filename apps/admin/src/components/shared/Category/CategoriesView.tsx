"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  categoryKeys,
  useActivateCategory,
  useCategories,
  useDeactivateCategory,
} from "@/queries/categories";
import { categoryService } from "@/services/categories";
import { DEFAULT_CATEGORY_FILTERS, PAGE_SIZE_CATEGORY } from "@/types/category";
import type { Category, CategorySortKey, ViewMode } from "@/types/category";
import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { CatalogHeader } from "../CatalogControls";
import { CatalogAvailabilityDialog } from "../CatalogAvailabilityDialog";
import { CategoriesList } from "./CategoriesList";
import { CategoriesSkeleton } from "./CategoriesSkeleton";
import { CategoryBouquetsModal } from "./CategoryBouquetsModal";
import { CreateCategoryDrawer } from "./CreateCategoryDrawer";
import { EditCategoryDrawer } from "./EditCategoryDrawer";

const sorts = [
  ["name:ASC", "Nom A à Z"],
  ["name:DESC", "Nom Z à A"],
  ["bouquetCount:DESC", "Plus de bouquets"],
  ["bouquetCount:ASC", "Moins de bouquets"],
];

export function CategoriesView() {
  const [filters, setFilters] = useState(DEFAULT_CATEGORY_FILTERS);
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [limit, setLimit] = useState(PAGE_SIZE_CATEGORY);
  const [createOpen, setCreateOpen] = useState(false);
  const [edit, setEdit] = useState<Category | null>(null);
  const [selected, setSelected] = useState<Category | null>(null);
  const [target, setTarget] = useState<Category | null>(null);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [linkedBouquets, setLinkedBouquets] = useState(false);
  const locked = useRef(false);
  const query = useCategories();
  const queryClient = useQueryClient();
  const activate = useActivateCategory();
  const deactivate = useDeactivateCategory();
  const pending = activate.isPending || deactivate.isPending;
  const search = filters.search.trim().toLocaleLowerCase("fr");
  const [field, direction] = filters.sort.split(":");
  const categories = (query.data ?? []).filter((category) =>
    category.name.toLocaleLowerCase("fr").includes(search),
  );
  categories.sort((left, right) => {
    const byName = left.name.localeCompare(right.name, "fr");
    const comparison =
      field === "name" ? byName : left.bouquetCount - right.bouquetCount;
    return (direction === "ASC" ? comparison : -comparison) || byName;
  });
  const hasFilters = Boolean(
    search || filters.sort !== DEFAULT_CATEGORY_FILTERS.sort,
  );

  function reset() {
    setFilters(DEFAULT_CATEGORY_FILTERS);
    setLimit(PAGE_SIZE_CATEGORY);
  }

  async function requestAvailability(category: Category) {
    if (locked.current) return;
    setActionError("");
    setLinkedBouquets(false);
    if (!category.isActive) {
      setTarget(category);
      return;
    }

    locked.current = true;
    setCheckingId(category.id);
    try {
      const result = await queryClient.fetchQuery({
        queryKey: categoryKeys.deactivateCheck(category.id),
        queryFn: () => categoryService.checkDeactivate(category.id),
        staleTime: 0,
      });
      if (!result.canDeactivate) {
        setActionError(
          result.message + " Réaffectez les bouquets avant de réessayer.",
        );
        setLinkedBouquets(result.bouquetCount > 0);
      }
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Impossible de vérifier les bouquets liés.",
      );
    } finally {
      locked.current = false;
      setCheckingId(null);
      setTarget(category);
    }
  }

  async function confirmAvailability() {
    if (!target || locked.current) return;
    locked.current = true;
    try {
      if (target.isActive) {
        await deactivate.mutateAsync(target.id);
      } else {
        await activate.mutateAsync(target.id);
      }
      toast.success(
        target.isActive ? "Catégorie désactivée" : "Catégorie activée",
      );
      setTarget(null);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Impossible de modifier la catégorie.",
      );
      setLinkedBouquets(target.isActive);
    } finally {
      locked.current = false;
    }
  }

  return (
    <>
      <CatalogHeader
        title="Catégories"
        action="Nouvelle catégorie"
        onCreate={() => setCreateOpen(true)}
      />
      <main className="min-w-0 space-y-3 bg-herbier-canvas px-4 pt-2 pb-[calc(5rem+env(safe-area-inset-bottom))] sm:px-6 lg:pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <Input
            aria-label="Rechercher une catégorie"
            placeholder="Rechercher une catégorie…"
            value={filters.search}
            onChange={(event) => {
              setFilters({ ...filters, search: event.target.value });
              setLimit(PAGE_SIZE_CATEGORY);
            }}
            className="min-h-11 w-full border-herbier-field sm:min-w-48 sm:flex-1"
          />
          <label className="flex min-h-11 items-center gap-2 text-sm">
            Tri
            <select
              value={filters.sort}
              className="min-h-11 rounded-lg border border-herbier-field bg-background px-2"
              onChange={(event) => {
                setFilters({
                  ...filters,
                  sort: event.target.value as CategorySortKey,
                });
                setLimit(PAGE_SIZE_CATEGORY);
              }}
            >
              {sorts.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <div
            className="flex w-full gap-1 rounded-xl bg-secondary-fixed p-1 sm:w-auto"
            role="group"
            aria-label="Affichage des catégories"
          >
            {(["grid", "list"] as const).map((mode) => (
              <Button
                type="button"
                key={mode}
                aria-pressed={viewMode === mode}
                variant="ghost"
                className="min-h-11 flex-1 rounded-lg aria-pressed:border-primary aria-pressed:bg-card aria-pressed:text-primary sm:flex-none"
                onClick={() => setViewMode(mode)}
              >
                {mode === "grid" ? "Grille" : "Liste"}
              </Button>
            ))}
          </div>
        </div>
        {query.isPending ? (
          <CategoriesSkeleton viewMode={viewMode} />
        ) : query.isError ? (
          <div className="rounded-xl border bg-card p-8 text-center">
            <p role="alert">Impossible de charger les catégories.</p>
            <Button
              type="button"
              className="mt-3 min-h-11 rounded-full"
              variant="outline"
              onClick={() => query.refetch()}
            >
              Réessayer
            </Button>
          </div>
        ) : categories.length === 0 ? (
          <div className="rounded-xl border bg-card p-8 text-center">
            <h2 className="font-heading text-xl">
              {hasFilters ? "Aucun résultat" : "Aucune catégorie"}
            </h2>
            <Button
              type="button"
              className="mt-3 min-h-11 rounded-full"
              variant="outline"
              onClick={hasFilters ? reset : () => setCreateOpen(true)}
            >
              {hasFilters ? "Réinitialiser les filtres" : "Créer une catégorie"}
            </Button>
          </div>
        ) : (
          <>
            <CategoriesList
              categories={categories.slice(0, limit)}
              mode={viewMode}
              onEdit={setEdit}
              onSelect={setSelected}
              onAvailability={requestAvailability}
              checkingId={checkingId}
            />
            <p className="text-sm text-muted-foreground">
              {categories.length} catégorie{categories.length > 1 ? "s" : ""}
            </p>
            {categories.length > limit && (
              <Button
                type="button"
                variant="outline"
                className="min-h-11 rounded-full"
                onClick={() => setLimit((value) => value + PAGE_SIZE_CATEGORY)}
              >
                Afficher plus de catégories
              </Button>
            )}
          </>
        )}
        {target && (
          <CatalogAvailabilityDialog
            kind="category"
            name={target.name}
            activate={!target.isActive}
            pending={pending}
            error={actionError || undefined}
            onClose={() => {
              if (!locked.current) setTarget(null);
            }}
            onConfirm={confirmAvailability}
            onShowBouquets={
              linkedBouquets
                ? () => {
                    setSelected(target);
                    setTarget(null);
                  }
                : undefined
            }
          />
        )}
        {createOpen && (
          <CreateCategoryDrawer open onClose={() => setCreateOpen(false)} />
        )}
        {edit && (
          <EditCategoryDrawer category={edit} onClose={() => setEdit(null)} />
        )}
        {selected && (
          <CategoryBouquetsModal
            category={selected}
            onClose={() => setSelected(null)}
          />
        )}
      </main>
    </>
  );
}
