"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  FolderOpen,
  LayoutGrid,
  List,
  Loader2,
  Plus,
  Power,
  PowerOff,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useDebounce } from "@/hooks/useDebounce";
import {
  categoryKeys,
  useActivateCategory,
  useCategories,
  useDeactivateCategory,
} from "@/queries/categories";
import { categoryService } from "@/services/categories";
import {
  DEFAULT_CATEGORY_FILTERS,
  PAGE_SIZE_CATEGORY,
  type Category,
  type CategoryFilters,
  type CategorySortKey,
  type ViewMode,
} from "@/types/category";
import { CategoriesGrid } from "./CategoriesGrid";
import { CategoriesList } from "./CategoriesList";
import { CategoriesSkeleton } from "./CategoriesSkeleton";
import { CategoryBouquetsModal } from "./CategoryBouquetsModal";
import { CreateCategoryDrawer } from "./CreateCategoryDrawer";
import { EditCategoryDrawer } from "./EditCategoryDrawer";

const SORT_OPTIONS: { value: CategorySortKey; label: string }[] = [
  { value: "name:ASC", label: "Nom A→Z" },
  { value: "name:DESC", label: "Nom Z→A" },
  { value: "bouquetCount:DESC", label: "Plus de bouquets" },
  { value: "bouquetCount:ASC", label: "Moins de bouquets" },
];

function sortCategories(
  categories: Category[],
  sort: CategorySortKey,
): Category[] {
  const [field, dir] = sort.split(":") as [
    "name" | "bouquetCount",
    "ASC" | "DESC",
  ];
  return [...categories].sort((a, b) => {
    const aVal = field === "name" ? a.name.toLowerCase() : a.bouquetCount;
    const bVal = field === "name" ? b.name.toLowerCase() : b.bouquetCount;
    if (aVal < bVal) return dir === "ASC" ? -1 : 1;
    if (aVal > bVal) return dir === "ASC" ? 1 : -1;
    return 0;
  });
}

export function CategoriesView() {
  const queryClient = useQueryClient();

  const [filters, setFilters] = useState<CategoryFilters>(
    DEFAULT_CATEGORY_FILTERS,
  );
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE_CATEGORY);

  // Deactivation flow
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [confirmDeactivate, setConfirmDeactivate] = useState<Category | null>(
    null,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Activation flow
  const [confirmActivate, setConfirmActivate] = useState<Category | null>(null);

  // Bouquets modal
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(
    null,
  );

  // Create drawer
  const [createOpen, setCreateOpen] = useState(false);

  // Edit drawer
  const [editCategory, setEditCategory] = useState<Category | null>(null);

  const sentinelRef = useRef<HTMLDivElement>(null);
  const debouncedSearch = useDebounce(filters.search, 350);

  const { data, isLoading } = useCategories();
  const deactivateMutation = useDeactivateCategory();
  const activateMutation = useActivateCategory();

  const filtered = useMemo(() => {
    const all = data ?? [];
    const searched = debouncedSearch
      ? all.filter((c) =>
          c.name.toLowerCase().includes(debouncedSearch.toLowerCase()),
        )
      : all;
    return sortCategories(searched, filters.sort);
  }, [data, debouncedSearch, filters.sort]);

  const visible = filtered.slice(0, visibleCount);
  const hasMore = visibleCount < filtered.length;

  useEffect(() => {
    setVisibleCount(PAGE_SIZE_CATEGORY);
  }, [debouncedSearch, filters.sort]);

  useEffect(() => {
    if (!hasMore) return;
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisibleCount((prev) => prev + PAGE_SIZE_CATEGORY);
        }
      },
      { threshold: 0.1 },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore]);

  function handleFilters(patch: Partial<CategoryFilters>) {
    setFilters((f) => ({ ...f, ...patch }));
  }

  // Deactivation — step 1: vérification backend
  async function handleDeactivateClick(category: Category) {
    setCheckingId(category.id);
    try {
      const result = await queryClient.fetchQuery({
        queryKey: categoryKeys.deactivateCheck(category.id),
        queryFn: () => categoryService.checkDeactivate(category.id),
        staleTime: 0,
      });
      if (result.canDeactivate) {
        setConfirmDeactivate(category);
      } else {
        setErrorMessage(result.message);
      }
    } catch {
      toast.error("Erreur lors de la vérification de la catégorie");
    } finally {
      setCheckingId(null);
    }
  }

  // Deactivation — step 2: confirmation
  function handleConfirmDeactivate() {
    if (!confirmDeactivate) return;
    deactivateMutation.mutate(confirmDeactivate.id, {
      onSuccess: () => {
        toast.success(`"${confirmDeactivate.name}" désactivée avec succès`);
        setConfirmDeactivate(null);
      },
      onError: (err) => {
        toast.error(err.message || "Erreur lors de la désactivation");
        setConfirmDeactivate(null);
      },
    });
  }

  // Activation — step 1: demande de confirmation
  function handleActivateClick(category: Category) {
    setConfirmActivate(category);
  }

  // Activation — step 2: confirmation
  function handleConfirmActivate() {
    if (!confirmActivate) return;
    activateMutation.mutate(confirmActivate.id, {
      onSuccess: () => {
        toast.success(`"${confirmActivate.name}" activée avec succès`);
        setConfirmActivate(null);
      },
      onError: (err) => {
        toast.error(err.message || "Erreur lors de l'activation");
        setConfirmActivate(null);
      },
    });
  }

  const loadingId: string | null =
    checkingId ||
    (deactivateMutation.isPending ? confirmDeactivate?.id : undefined) ||
    (activateMutation.isPending ? confirmActivate?.id : undefined) ||
    null;

  const activeFilterCount = filters.search ? 1 : 0;
  const hasActiveFilters = activeFilterCount > 0;

  // Extracted to avoid nested ternaries
  const countLabel = (() => {
    if (filtered.length === 0) return "Aucun résultat";
    const plural = filtered.length > 1 ? "s" : "";
    return `${Math.min(visibleCount, filtered.length)} / ${filtered.length} catégorie${plural}`;
  })();

  function renderContent() {
    if (isLoading) return <CategoriesSkeleton viewMode={viewMode} />;

    if (visible.length === 0) {
      const isFiltered = Boolean(debouncedSearch);
      return (
        <div className="flex flex-col items-center justify-center py-24 gap-4 text-center">
          <div className="rounded-full bg-gray-100 p-4">
            {isFiltered ? (
              <Search className="h-8 w-8 text-gray-400" />
            ) : (
              <FolderOpen className="h-8 w-8 text-gray-400" />
            )}
          </div>
          <div>
            <p className="text-sm font-medium text-gray-700">
              {isFiltered
                ? `Aucun résultat pour « ${debouncedSearch} »`
                : "Aucune catégorie pour l'instant"}
            </p>
            <p className="mt-1 text-xs text-gray-400">
              {isFiltered
                ? "Essayez un autre terme de recherche."
                : "Créez votre première catégorie en cliquant sur « Ajouter »."}
            </p>
          </div>
        </div>
      );
    }

    if (viewMode === "grid") {
      return (
        <CategoriesGrid
          categories={visible}
          onDeactivate={handleDeactivateClick}
          onActivate={handleActivateClick}
          onSelect={setSelectedCategory}
          onEdit={setEditCategory}
          loadingId={loadingId}
        />
      );
    }
    return (
      <CategoriesList
        categories={visible}
        onDeactivate={handleDeactivateClick}
        onActivate={handleActivateClick}
        onSelect={setSelectedCategory}
        onEdit={setEditCategory}
        loadingId={loadingId}
      />
    );
  }

  return (
    <>
      <div className="flex flex-col gap-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Catégories</h1>
            <p className="mt-1 text-sm text-gray-500">
              Gérez les catégories de votre catalogue floral.
            </p>
          </div>
        </div>
        <div>
          <Button
            onClick={() => setCreateOpen(true)}
            className="bg-[var(--primary-container)] hover:bg-[var(--primary)] text-white gap-2 md:w-auto"
          >
            <Plus className="h-4 w-4" />
            Ajouter une catégorie
          </Button>
        </div>

        {/* Search */}
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Rechercher une catégorie..."
            value={filters.search}
            onChange={(e) => handleFilters({ search: e.target.value })}
            className="pl-9 h-10 text-sm w-full"
          />
        </div>

        {/* Filters bar */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Sort */}
          <div className="flex items-center gap-2 max-w-sm">
            <Select
              value={filters.sort}
              onValueChange={(v) =>
                handleFilters({ sort: v as CategorySortKey })
              }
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
          </div>
          {/* Separator */}
          <div className="h-5 w-px bg-gray-200" />

          {/* View mode toggle */}
          <div className="flex items-center gap-1 rounded-lg border bg-gray-50 p-0.5">
            <button
              onClick={() => setViewMode("grid")}
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === "grid"
                  ? "bg-white shadow-sm text-[#277475]"
                  : "text-gray-400 hover:text-gray-600"
              }`}
              title="Vue grille"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === "list"
                  ? "bg-white shadow-sm text-[#277475]"
                  : "text-gray-400 hover:text-gray-600"
              }`}
              title="Vue liste"
            >
              <List className="h-4 w-4" />
            </button>
          </div>

          {/* Reset */}
          {hasActiveFilters && (
            <Button
              onClick={() => setFilters(DEFAULT_CATEGORY_FILTERS)}
              className="flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm text-gray-600 hover:text-gray-600 transition-colors"
              variant="outline"
            >
              <X className="h-3.5 w-3.5" />
              Réinitialiser
              <Badge
                variant="destructive"
                className="h-4 min-w-4 px-1 text-[10px] rounded-full"
              >
                {activeFilterCount}
              </Badge>
            </Button>
          )}
        </div>

        {/* Count info */}
        {!isLoading && <p className="text-xs text-gray-400">{countLabel}</p>}

        {/* Content */}
        {renderContent()}

        {/* Infinite scroll sentinel */}
        {hasMore && (
          <div ref={sentinelRef} className="flex justify-center py-4">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-gray-200 border-t-[#277475]" />
          </div>
        )}
      </div>

      {/* Dialog — désactivation impossible */}
      <AlertDialog
        open={Boolean(errorMessage)}
        onOpenChange={(open) => {
          if (!open) setErrorMessage(null);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-red-50">
              <PowerOff className="text-red-500" />
            </AlertDialogMedia>
            <AlertDialogTitle>Désactivation impossible</AlertDialogTitle>
            <AlertDialogDescription>{errorMessage}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => setErrorMessage(null)}
            >
              Compris
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog — confirmation désactivation */}
      <AlertDialog
        open={Boolean(confirmDeactivate)}
        onOpenChange={(open) => {
          if (!open && !deactivateMutation.isPending)
            setConfirmDeactivate(null);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-orange-50">
              <PowerOff className="text-orange-500" />
            </AlertDialogMedia>
            <AlertDialogTitle>
              Désactiver &ldquo;{confirmDeactivate?.name}&rdquo; ?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Cette catégorie sera désactivée et ne sera plus visible sur le
              site. Aucun bouquet n&apos;y est lié.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmDeactivate(null)}
              disabled={deactivateMutation.isPending}
            >
              Annuler
            </Button>
            <Button
              onClick={handleConfirmDeactivate}
              disabled={deactivateMutation.isPending}
              className="gap-2 bg-red-600 hover:bg-red-700 text-white"
            >
              {deactivateMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              Désactiver
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Drawer — création catégorie */}
      <CreateCategoryDrawer
        open={createOpen}
        onClose={() => setCreateOpen(false)}
      />

      {/* Drawer — édition catégorie */}
      <EditCategoryDrawer
        category={editCategory}
        onClose={() => setEditCategory(null)}
      />

      {/* Modal — bouquets liés */}
      <CategoryBouquetsModal
        category={selectedCategory}
        onClose={() => setSelectedCategory(null)}
      />

      {/* Dialog — confirmation activation */}
      <AlertDialog
        open={Boolean(confirmActivate)}
        onOpenChange={(open) => {
          if (!open && !activateMutation.isPending) setConfirmActivate(null);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-green-50">
              <Power className="text-green-600" />
            </AlertDialogMedia>
            <AlertDialogTitle>
              Activer &ldquo;{confirmActivate?.name}&rdquo; ?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Cette catégorie sera visible sur le site et pourra recevoir des
              bouquets.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmActivate(null)}
              disabled={activateMutation.isPending}
            >
              Annuler
            </Button>
            <Button
              onClick={handleConfirmActivate}
              disabled={activateMutation.isPending}
              className="gap-2 bg-green-600 hover:bg-green-700 text-white"
            >
              {activateMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              Activer
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
