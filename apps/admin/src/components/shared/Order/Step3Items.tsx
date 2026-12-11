"use client";

import { useDebounce } from "@/hooks/useDebounce";
import { formatPrice } from "@/lib/format";
import { useBouquetSearch } from "@/queries/bouquets";
import type { WalkInItemsFormValues } from "@/schemas/order.schema";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Layers,
  Loader2,
  Package,
  Search,
  X,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type {
  FieldErrors,
  UseFormSetValue,
  UseFormWatch,
} from "react-hook-form";
import {
  CustomCompositionBuilder,
  type CustomOrderItem,
} from "./CustomCompositionBuilder";

// ─── Types ────────────────────────────────────────────────────────────────────

type ItemMode = "BOUQUET" | "CUSTOM";

interface BouquetSearchItem {
  id: string;
  name: string;
  calculatedPrice: number | string;
  thumbnail: string | null;
}

// ─── BouquetAutocomplete ──────────────────────────────────────────────────────

interface BouquetAutocompleteProps {
  readonly onSelect: (bouquet: BouquetSearchItem) => void;
  readonly excludeIds: string[];
}

function BouquetAutocomplete({
  onSelect,
  excludeIds,
}: BouquetAutocompleteProps) {
  const [inputValue, setInputValue] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const debouncedQ = useDebounce(inputValue, 300);
  const containerRef = useRef<HTMLDivElement>(null);
  const observerRef = useRef<HTMLDivElement>(null);

  const {
    data,
    isLoading,
    isError,
    refetch,
    isFetchingNextPage,
    fetchNextPage,
    hasNextPage,
  } = useBouquetSearch(debouncedQ);

  const allResults =
    data?.pages.flatMap((p) => p.data as BouquetSearchItem[]) ?? [];

  const filtered = allResults.filter((b) => !excludeIds.includes(b.id));

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const el = observerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  function handleSelect(bouquet: BouquetSearchItem) {
    onSelect(bouquet);
    setInputValue("");
    setIsOpen(false);
  }

  const showDropdown = isOpen && debouncedQ.length >= 2;

  return (
    <div ref={containerRef} className="relative">
      <div className="relative w-full">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant pointer-events-none" />
        <input
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          aria-label="Rechercher un bouquet"
          placeholder="Rechercher un bouquet…"
          className="w-full min-h-11 rounded-lg border border-herbier-field bg-background pl-11 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
        />
        {inputValue && (
          <button
            type="button"
            onClick={() => {
              setInputValue("");
              setIsOpen(false);
            }}
            aria-label="Effacer la recherche"
            className="absolute right-0 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center text-muted-foreground hover:text-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {inputValue.length > 0 && inputValue.length < 2 && (
        <p className="text-xs text-on-surface-variant mt-1 pl-1">
          Tapez au moins 2 caractères
        </p>
      )}

      {showDropdown && (
        <div className="mt-2 max-h-56 overflow-y-auto rounded-lg border bg-card">
          {isLoading && (
            <div className="flex items-center justify-center gap-2 py-4 text-xs text-on-surface-variant">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Recherche...
            </div>
          )}

          {isError && (
            <div className="p-2 text-sm">
              <p role="alert">La recherche a échoué.</p>
              <button
                type="button"
                className="min-h-11 text-primary underline"
                onClick={() => refetch()}
              >
                Relancer la recherche
              </button>
            </div>
          )}

          {!isLoading && !isError && filtered.length === 0 && (
            <div className="py-4 text-center text-xs text-on-surface-variant">
              Aucun résultat pour « {debouncedQ} »
            </div>
          )}

          {!isLoading &&
            filtered.map((bouquet) => (
              <button
                key={bouquet.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleSelect(bouquet)}
                className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-surface-container transition-colors text-left cursor-pointer"
              >
                <div className="w-9 h-9 rounded-md bg-surface-container border border-outline-variant overflow-hidden shrink-0">
                  {bouquet.thumbnail ? (
                    <Image
                      src={bouquet.thumbnail}
                      alt={bouquet.name}
                      width={36}
                      height={36}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Package className="w-4 h-4 text-on-surface-variant opacity-40" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-on-surface truncate">
                    {bouquet.name}
                  </p>
                  <p className="text-xs text-primary font-medium">
                    {formatPrice(Number(bouquet.calculatedPrice))}
                  </p>
                </div>
              </button>
            ))}

          <div ref={observerRef} className="h-1" />

          {isFetchingNextPage && (
            <div className="flex justify-center py-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-on-surface-variant" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── SelectedItemRow ──────────────────────────────────────────────────────────

interface SelectedItemRowProps {
  readonly index: number;
  readonly item: WalkInItemsFormValues["items"][number];
  readonly onQuantityChange: (index: number, qty: number) => void;
  readonly onRemove: (index: number) => void;
  readonly quantityError?: string;
}

function SelectedItemRow({
  index,
  item,
  onQuantityChange,
  onRemove,
  quantityError,
}: SelectedItemRowProps) {
  const isCustom = item.productType === "CUSTOM";
  const productCount = item.customComposition?.length ?? 0;

  return (
    <div className="flex items-start gap-3 p-3 border border-outline-variant rounded-lg bg-surface-container/30">
      {/* Thumbnail / icône */}
      <div className="w-10 h-10 rounded-md bg-surface-container border border-outline-variant overflow-hidden shrink-0 flex items-center justify-center">
        {!isCustom && item.thumbnail ? (
          <Image
            src={item.thumbnail}
            alt={item.bouquetName}
            width={40}
            height={40}
            className="w-full h-full object-cover"
          />
        ) : isCustom ? (
          <Layers className="w-4 h-4 text-primary opacity-70" />
        ) : (
          <Package className="w-4 h-4 text-on-surface-variant opacity-40" />
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-medium text-on-surface leading-tight truncate">
              {item.bouquetName}
            </p>
            {isCustom && (
              <p className="text-xs text-on-surface-variant mt-0.5">
                {productCount} produit{productCount > 1 ? "s" : ""}
                {item.saveBouquet && (
                  <span className="ml-1.5 inline-flex items-center gap-0.5 text-primary">
                    · <Check className="w-3 h-3" /> Sera sauvegardé
                  </span>
                )}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onRemove(index)}
            aria-label={`Retirer ${item.bouquetName}`}
            className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-destructive"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <Check className="w-3 h-3 text-primary" />
            <span className="text-xs font-semibold text-primary">
              {formatPrice(item.unitPrice)}
            </span>
          </div>

          <div className="flex items-center gap-1.5 ml-auto">
            <button
              type="button"
              aria-label={`Diminuer la quantité de ${item.bouquetName}`}
              disabled={item.quantity <= 1}
              onClick={() => onQuantityChange(index, item.quantity - 1)}
              className="size-11 rounded-full border border-outline-variant flex items-center justify-center hover:bg-surface-container transition-colors cursor-pointer text-on-surface-variant text-sm leading-none"
            >
              −
            </button>
            <span className="text-sm font-medium text-on-surface w-5 text-center">
              {item.quantity}
            </span>
            <button
              type="button"
              aria-label={`Augmenter la quantité de ${item.bouquetName}`}
              onClick={() => onQuantityChange(index, item.quantity + 1)}
              className="size-11 rounded-full border border-outline-variant flex items-center justify-center hover:bg-surface-container transition-colors cursor-pointer text-on-surface-variant text-sm leading-none"
            >
              +
            </button>
          </div>
        </div>

        <p className="text-xs text-on-surface-variant">
          Sous-total :{" "}
          <span className="font-medium text-on-surface">
            {formatPrice(item.unitPrice * item.quantity)}
          </span>
        </p>

        {quantityError && <p className="text-error text-xs">{quantityError}</p>}
      </div>
    </div>
  );
}

// ─── Step 3 Items ─────────────────────────────────────────────────────────────

interface Step3ItemsProps {
  readonly watch: UseFormWatch<WalkInItemsFormValues>;
  readonly setValue: UseFormSetValue<WalkInItemsFormValues>;
  readonly errors: FieldErrors<WalkInItemsFormValues>;
  readonly onBack: () => void;
  readonly onNext: () => void;
  readonly backLabel?: string;
  readonly nextLabel?: string;
  readonly showNavigation?: boolean;
}

export function Step3Items({
  watch,
  setValue,
  errors,
  onBack,
  onNext,
  backLabel = "Retour",
  nextLabel = "Suivant",
  showNavigation = true,
}: Step3ItemsProps) {
  const [mode, setMode] = useState<ItemMode>("BOUQUET");
  const items = watch("items");

  const bouquetIds = items
    .filter((i) => i.productType === "BOUQUET" && i.bouquetId)
    .map((i) => i.bouquetId as string);

  function handleSelectBouquet(bouquet: BouquetSearchItem) {
    if (bouquetIds.includes(bouquet.id)) return;
    setValue("items", [
      ...items,
      {
        productType: "BOUQUET",
        bouquetId: bouquet.id,
        bouquetName: bouquet.name,
        unitPrice: Number(bouquet.calculatedPrice),
        quantity: 1,
        thumbnail: bouquet.thumbnail ?? undefined,
      },
    ]);
  }

  function handleAddCustom(item: CustomOrderItem) {
    setValue("items", [...items, item]);
  }

  function handleQuantityChange(index: number, qty: number) {
    setValue(
      "items",
      items.map((item, i) => (i === index ? { ...item, quantity: qty } : item)),
    );
  }

  function handleRemove(index: number) {
    setValue(
      "items",
      items.filter((_, i) => i !== index),
    );
  }

  const computedTotal = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0,
  );

  return (
    <div className="min-w-0 space-y-4">
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-on-surface flex items-center gap-2">
          <Package className="w-4 h-4" />
          Articles *
        </h3>

        {/* ── Toggle de mode ── */}
        <div className="grid grid-cols-2 gap-2">
          {(["BOUQUET", "CUSTOM"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className={`flex min-h-11 items-center justify-center gap-2 p-2.5 rounded-full border text-sm font-medium transition-colors cursor-pointer ${
                mode === m
                  ? "border-primary bg-primary/5 text-primary"
                  : "border-outline-variant text-on-surface-variant hover:bg-surface-container"
              }`}
            >
              {m === "BOUQUET" ? (
                <Package className="w-4 h-4" />
              ) : (
                <Layers className="w-4 h-4" />
              )}
              {m === "BOUQUET"
                ? "Chercher un bouquet"
                : "Composition personnalisée"}
            </button>
          ))}
        </div>

        {/* ── Zone d'ajout selon le mode ── */}
        {mode === "BOUQUET" ? (
          <BouquetAutocomplete
            onSelect={handleSelectBouquet}
            excludeIds={bouquetIds}
          />
        ) : (
          <CustomCompositionBuilder onAdd={handleAddCustom} />
        )}

        {/* Erreur racine (min 1 article) */}
        {errors.items && !Array.isArray(errors.items) && (
          <p className="text-error text-xs">{errors.items.message as string}</p>
        )}

        {/* État vide */}
        {items.length === 0 && (
          <div className="py-6 text-center border border-dashed border-outline-variant rounded-lg">
            <Package className="w-8 h-8 text-on-surface-variant mx-auto mb-2 opacity-40" />
            <p className="text-xs text-on-surface-variant">
              Aucun article — ajoutez un bouquet ou une composition
            </p>
          </div>
        )}

        {/* Liste des articles */}
        {items.length > 0 && (
          <div className="space-y-2">
            {items.map((item, index) => (
              <SelectedItemRow
                key={item.bouquetId ?? `custom-${index}`}
                index={index}
                item={item}
                onQuantityChange={handleQuantityChange}
                onRemove={handleRemove}
                quantityError={
                  Array.isArray(errors.items)
                    ? errors.items[index]?.quantity?.message
                    : undefined
                }
              />
            ))}

            <div className="flex items-center justify-between px-3 py-2 bg-primary/5 border border-primary/20 rounded-lg">
              <span className="text-sm font-medium text-on-surface">
                Total estimé
              </span>
              <span className="text-sm font-semibold text-primary">
                {formatPrice(computedTotal)}
              </span>
            </div>
          </div>
        )}
      </div>

      {showNavigation && (
        <div className="flex items-center gap-3 pt-4 border-t border-outline-variant">
          <button
            type="button"
            onClick={onBack}
            className="btn-secondary flex min-h-11 items-center gap-1.5 rounded-full px-4 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            {backLabel}
          </button>
          <div className="flex-1" />
          <button
            type="button"
            onClick={onNext}
            className="btn-primary flex min-h-11 items-center gap-1.5 rounded-full px-6 cursor-pointer"
          >
            {nextLabel}
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
