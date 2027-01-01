"use client";

import { FieldError } from "@/components/shared/FieldError";

import { EmptyState, ListError } from "@/components/shared/LoadState";
import { PreviewDialog } from "@/components/shared/Preview/PreviewDialog";

import { Segmented } from "@/components/shared/Segmented";
import { Header } from "@/components/shared/Header/Header";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  MenuOption,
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
import { useColors } from "@/queries/colors";
import {
  BOUQUET_CHECK_LABELS,
  BOUQUET_STATUS_CONFIG,
  DEFAULT_BOUQUET_FILTERS,
} from "@/types/bouquet";
import type { Bouquet, BouquetCheck, BouquetFilters } from "@/types/bouquet";
import { savedSource } from "@/lib/preview";
import { ArrowUpDown, CircleCheck, Flower2, Plus, RotateCcw, Search, X } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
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

const BOUQUET_CHECKS = Object.keys(BOUQUET_CHECK_LABELS) as BouquetCheck[];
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
  const sortId = useId();
  const router = useRouter();
  const params = useSearchParams();
  const check = BOUQUET_CHECKS.find((one) => one === params.get("check"));
  const colorId = params.get("color") ?? undefined;
  const color = useColors().data?.find((one) => one.id === colorId);
  const chip = useRef<HTMLButtonElement>(null);
  const [filters, setFilters] = useState<BouquetFilters>(
    DEFAULT_BOUQUET_FILTERS,
  );
  const [page, setPage] = useState(1);
  const [seenAddress, setSeenAddress] = useState(`${check}/${colorId}`);
  if (`${check}/${colorId}` !== seenAddress) {
    setSeenAddress(`${check}/${colorId}`);
    setPage(1);
  }
  const [showFilters, setShowFilters] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const createTrigger = useRef<HTMLButtonElement>(null);
  const [edit, setEdit] = useState<Bouquet | null>(null);
  const editTrigger = useRef<HTMLButtonElement>(null);
  const [preview, setPreview] = useState<Bouquet | null>(null);
  const previewTrigger = useRef<HTMLButtonElement>(null);
  const [target, setTarget] = useState<Bouquet | null>(null);
  const [actionError, setActionError] = useState("");
  const locked = useRef(false);
  const search = useDebounce(filters.search.trim(), 350);
  const query = useBouquets({ ...filters, search, check, colorId }, page);
  const activate = useActivateBouquet();
  const remove = useDeleteBouquet();
  const changing = activate.isPending || remove.isPending;
  const isActivation = target?.status === "retired";
  const title = isActivation
    ? "Remettre le bouquet en vente"
    : "Retirer le bouquet de la vente";
  const hasFilters = Boolean(
    check ||
    colorId ||
    filters.search ||
    filters.status ||
    filters.sortBy !== DEFAULT_BOUQUET_FILTERS.sortBy ||
    filters.order !== DEFAULT_BOUQUET_FILTERS.order,
  );

  // Corrigé, le bouquet quitte la liste avec le bouton qui avait le focus : il va sur la pastille
  useEffect(() => {
    const opener = editTrigger.current;
    if (!opener || opener.isConnected || !chip.current || document.activeElement !== document.body) return;
    chip.current.focus();
    // Une seule fois : les rechargements suivants ne reprennent plus le focus
    editTrigger.current = null;
  }, [query.data]);

  /** Retire ce qui vient de l'adresse. */
  function removeAddressFilter() {
    router.replace("/bouquets", { scroll: false });
  }

  function resetFilters() {
    changeFilters(DEFAULT_BOUQUET_FILTERS);
    if (check || colorId) removeAddressFilter();
  }

  // Vide à cause de la seule vérification : il n'y a plus rien à corriger
  const checked =
    check && !colorId && page === 1 && !filters.search && !filters.status;

  function openEdit(bouquet: Bouquet, trigger: HTMLButtonElement) {
    editTrigger.current = trigger;
    setEdit(bouquet);
  }

  function openPreview(bouquet: Bouquet, trigger: HTMLButtonElement) {
    previewTrigger.current = trigger;
    setPreview(bouquet);
  }

  // « Modifier » depuis l'aperçu : le formulaire rendra le focus à l'œil
  function editFromPreview() {
    if (!preview) return;
    editTrigger.current = previewTrigger.current;
    setEdit(preview);
    setPreview(null);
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
            <Segmented
              label="Disponibilité des bouquets"
              options={[undefined, ...statuses].map((status) => [status, status ? BOUQUET_STATUS_CONFIG[status].label : "Tous"] as const)}
              value={filters.status}
              onChange={(status) => changeFilters({ status })}
            />
            <div className="flex min-h-11 items-center gap-2 text-sm">
              <label htmlFor={sortId}>Tri</label>
              <Select
                value={`${filters.sortBy}:${filters.order}`}
                onValueChange={(value) => {
                  const [sortBy, order] = value.split(":") as [
                    BouquetFilters["sortBy"],
                    BouquetFilters["order"],
                  ];
                  changeFilters({ sortBy, order });
                }}
              >
                <SelectTrigger id={sortId} className="min-h-11 border-herbier-field">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {sorts.map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      <MenuOption icon={ArrowUpDown} label={label} />
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {hasFilters && (
              <Button
                type="button"
                variant="ghost"
                className="min-h-11 rounded-full"
                onClick={resetFilters}
              >
                <RotateCcw aria-hidden className="size-4" /> Réinitialiser
              </Button>
            )}
          </div>
        </div>
        {colorId && (
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>Couleur</span>
            <Button
              ref={chip}
              type="button"
              variant="outline"
              className="min-h-11 rounded-full bg-rose text-primary"
              aria-label={`Retirer le filtre couleur${color ? ` ${color.name}` : ""}`}
              onClick={removeAddressFilter}
            >
              {color?.name ?? "Choisie"}
              <X aria-hidden className="size-4" />
            </Button>
            {query.data && (
              <span role="status">{query.data.total} bouquet{query.data.total > 1 ? "s" : ""}</span>
            )}
          </div>
        )}
        {check && (
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>À vérifier</span>
            <Button
              ref={chip}
              type="button"
              variant="outline"
              className="min-h-11 rounded-full bg-rose text-primary"
              aria-label={`Retirer le filtre ${BOUQUET_CHECK_LABELS[check]}`}
              onClick={removeAddressFilter}
            >
              {BOUQUET_CHECK_LABELS[check]}
              <X aria-hidden className="size-4" />
            </Button>
            {query.data && (
              <span role="status">{query.data.total} bouquet{query.data.total > 1 ? "s" : ""}</span>
            )}
          </div>
        )}
        {query.isPending ? (
          <BouquetsSkeleton />
        ) : query.isError ? (
          <ListError title="Impossible de charger les bouquets" onRetry={() => void query.refetch()} />
        ) : query.data.data.length === 0 && checked ? (
          <EmptyState
            title="Plus rien à vérifier ici"
            text={`Aucun bouquet pour « ${BOUQUET_CHECK_LABELS[check]} ».`}
            icon={CircleCheck}
          >
            <Button asChild className="min-h-11 rounded-full">
              <Link href="/dashboard">Retour au tableau de bord</Link>
            </Button>
            <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={resetFilters}>
              Voir tous les bouquets
            </Button>
          </EmptyState>
        ) : query.data.data.length === 0 ? (
          <EmptyState
            title={hasFilters ? "Aucun résultat" : "Aucun bouquet"}
            text={hasFilters ? "Aucun bouquet ne correspond à ces filtres." : "Ajoutez votre premier bouquet."}
            icon={hasFilters ? Search : Flower2}
          >
            <Button
              type="button"
              variant="outline"
              onClick={(event) =>
                page > 1
                  ? setPage(1)
                  : hasFilters
                    ? resetFilters()
                    : openCreate(event)
              }
            >
              {page > 1
                ? "Revenir à la première page"
                : hasFilters
                  ? "Réinitialiser les filtres"
                  : "Créer un bouquet"}
            </Button>
          </EmptyState>
        ) : (
          <BouquetsTable
            bouquets={query.data.data}
            total={query.data.total}
            page={query.data.page}
            onPageChange={setPage}
            onEdit={openEdit}
            onPreview={openPreview}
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
        {preview && (
          <PreviewDialog
            saved
            source={savedSource(preview)}
            onClose={() => setPreview(null)}
            onEdit={editFromPreview}
            restoreFocusTo={previewTrigger}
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
                <FieldError>
                  {actionError}
                </FieldError>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="neutral"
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
