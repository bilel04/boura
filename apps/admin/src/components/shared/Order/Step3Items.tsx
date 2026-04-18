"use client";

import { useDebounce } from "@/hooks/useDebounce";
import { formatPrice } from "@/lib/format";
import { useBouquetSearch } from "@/queries/bouquets";
import type { WalkInItemsFormValues } from "@/schemas/order.schema";
import {
  Check,
  ChevronLeft,
  ChevronRight,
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

// ─── Types ────────────────────────────────────────────────────────────────────

interface BouquetSearchItem {
  id: string;
  name: string;
  calculatedPrice: number | string;
  thumbnail: string | null;
}

// ─── BouquetAutocomplete ──────────────────────────────────────────────────────

interface BouquetAutocompleteProps {
  onSelect: (bouquet: BouquetSearchItem) => void;
  excludeIds: string[];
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

  const { data, isLoading, isFetchingNextPage, fetchNextPage, hasNextPage } =
    useBouquetSearch(debouncedQ);

  const allResults =
    data?.pages.flatMap((p) => p.data as BouquetSearchItem[]) ?? [];

  const filtered = allResults.filter((b) => !excludeIds.includes(b.id));

  // Close on outside click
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

  // Infinite scroll inside dropdown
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
        {/* Icône search */}
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant pointer-events-none" />

        {/* Input */}
        <input
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder="Rechercher un bouquet..."
          className="w-full h-10 rounded-md border border-border bg-background pl-11 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
        />

        {/* Clear button */}
        {inputValue && (
          <button
            type="button"
            onClick={() => {
              setInputValue("");
              setIsOpen(false);
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Hint */}
      {inputValue.length > 0 && inputValue.length < 2 && (
        <p className="text-xs text-on-surface-variant mt-1 pl-1">
          Tapez au moins 2 caractères
        </p>
      )}

      {/* Dropdown */}
      {showDropdown && (
        <div className="absolute z-50 top-full mt-1 left-0 right-0 bg-surface-container-lowest border border-outline-variant rounded-lg shadow-lg max-h-56 overflow-y-auto">
          {isLoading && (
            <div className="flex items-center justify-center gap-2 py-4 text-xs text-on-surface-variant">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Recherche...
            </div>
          )}

          {!isLoading && filtered.length === 0 && (
            <div className="py-4 text-center text-xs text-on-surface-variant">
              Aucun résultat pour « {debouncedQ} »
            </div>
          )}

          {!isLoading &&
            filtered.map((bouquet) => (
              <button
                key={bouquet.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()} // prevent blur before click
                onClick={() => handleSelect(bouquet)}
                className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-surface-container transition-colors text-left cursor-pointer"
              >
                {/* Thumbnail */}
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

          {/* Infinite scroll sentinel */}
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

// ─── Selected Item Row ─────────────────────────────────────────────────────────

interface SelectedItemRowProps {
  index: number;
  bouquetName: string;
  thumbnail: string | null;
  unitPrice: number;
  quantity: number;
  onQuantityChange: (index: number, qty: number) => void;
  onRemove: (index: number) => void;
  quantityError?: string;
}

function SelectedItemRow({
  index,
  bouquetName,
  thumbnail,
  unitPrice,
  quantity,
  onQuantityChange,
  onRemove,
  quantityError,
}: SelectedItemRowProps) {
  return (
    <div className="flex items-start gap-3 p-3 border border-outline-variant rounded-lg bg-surface-container/30">
      {/* Thumbnail */}
      <div className="w-10 h-10 rounded-md bg-surface-container border border-outline-variant overflow-hidden shrink-0">
        {thumbnail ? (
          <Image
            src={thumbnail}
            alt={bouquetName}
            width={40}
            height={40}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Package className="w-4 h-4 text-on-surface-variant opacity-40" />
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-medium text-on-surface leading-tight truncate">
            {bouquetName}
          </p>
          <button
            type="button"
            onClick={() => onRemove(index)}
            className="shrink-0 text-on-surface-variant hover:text-error transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-3">
          {/* Prix locked */}
          <div className="flex items-center gap-1.5">
            <Check className="w-3 h-3 text-primary" />
            <span className="text-xs font-semibold text-primary">
              {formatPrice(unitPrice)}
            </span>
          </div>

          {/* Quantité */}
          <div className="flex items-center gap-1.5 ml-auto">
            <button
              type="button"
              onClick={() => onQuantityChange(index, Math.max(1, quantity - 1))}
              className="w-6 h-6 rounded border border-outline-variant flex items-center justify-center hover:bg-surface-container transition-colors cursor-pointer text-on-surface-variant text-sm leading-none"
            >
              −
            </button>
            <span className="text-sm font-medium text-on-surface w-5 text-center">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => onQuantityChange(index, quantity + 1)}
              className="w-6 h-6 rounded border border-outline-variant flex items-center justify-center hover:bg-surface-container transition-colors cursor-pointer text-on-surface-variant text-sm leading-none"
            >
              +
            </button>
          </div>
        </div>

        {/* Sous-total ligne */}
        <p className="text-xs text-on-surface-variant">
          Sous-total :{" "}
          <span className="font-medium text-on-surface">
            {formatPrice(unitPrice * quantity)}
          </span>
        </p>

        {quantityError && <p className="text-error text-xs">{quantityError}</p>}
      </div>
    </div>
  );
}

// ─── Step 3 Items ─────────────────────────────────────────────────────────────

interface Step3ItemsProps {
  watch: UseFormWatch<WalkInItemsFormValues>;
  setValue: UseFormSetValue<WalkInItemsFormValues>;
  errors: FieldErrors<WalkInItemsFormValues>;
  onBack: () => void;
  onNext: () => void;
}

export function Step3Items({
  watch,
  setValue,
  errors,
  onBack,
  onNext,
}: Step3ItemsProps) {
  const items = watch("items");

  // Ids already selected — exclude from dropdown results
  const selectedIds = items.map((i) => i.bouquetId).filter(Boolean) as string[];

  function handleSelect(bouquet: BouquetSearchItem) {
    // Prevent duplicates (safety net on top of excludeIds)
    if (selectedIds.includes(bouquet.id)) return;
    setValue("items", [
      ...items,
      {
        bouquetId: bouquet.id,
        bouquetName: bouquet.name,
        unitPrice: Number(bouquet.calculatedPrice),
        productType: "BOUQUET",
        quantity: 1,
        thumbnail: bouquet.thumbnail ?? undefined,
      },
    ]);
  }

  function handleQuantityChange(index: number, qty: number) {
    const updated = items.map((item, i) =>
      i === index ? { ...item, quantity: qty } : item,
    );
    setValue("items", updated);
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
    <div className="space-y-4">
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-on-surface flex items-center gap-2">
          <Package className="w-4 h-4" />
          Articles *
        </h3>

        <BouquetAutocomplete onSelect={handleSelect} excludeIds={selectedIds} />

        {/* Root error (min 1 item) */}
        {errors.items && !Array.isArray(errors.items) && (
          <p className="text-error text-xs">{errors.items.message as string}</p>
        )}

        {/* Empty state */}
        {items.length === 0 && (
          <div className="py-6 text-center border border-dashed border-outline-variant rounded-lg">
            <Package className="w-8 h-8 text-on-surface-variant mx-auto mb-2 opacity-40" />
            <p className="text-xs text-on-surface-variant">
              Recherchez et sélectionnez des bouquets
            </p>
          </div>
        )}

        {/* Selected items */}
        {items.length > 0 && (
          <div className="space-y-2">
            {items.map((item, index) => (
              <SelectedItemRow
                key={item.bouquetId}
                index={index}
                bouquetName={item.bouquetName}
                thumbnail={item.thumbnail ?? null}
                unitPrice={item.unitPrice}
                quantity={item.quantity}
                onQuantityChange={handleQuantityChange}
                onRemove={handleRemove}
                quantityError={
                  Array.isArray(errors.items)
                    ? errors.items[index]?.quantity?.message
                    : undefined
                }
              />
            ))}

            {/* Total */}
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

      {/* Nav */}
      <div className="flex items-center gap-3 pt-4 border-t border-outline-variant">
        <button
          type="button"
          onClick={onBack}
          className="btn-secondary flex items-center gap-1.5 px-4 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          Retour
        </button>
        <div className="flex-1" />
        <button
          type="button"
          onClick={onNext}
          className="btn-primary px-6 flex items-center gap-1.5 cursor-pointer"
        >
          Suivant
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
