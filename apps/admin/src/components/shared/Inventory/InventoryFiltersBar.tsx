"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  countActiveFilters,
  DEFAULT_FILTERS,
  inventoryUnitLabel,
} from "@/types/inventory";
import { useUnits } from "@/queries/inventory";
import type {
  InventoryFilters,
  SortOption,
  SortOrder,
  UnitType,
} from "@/types/inventory";
import { ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

interface InventoryFiltersBarProps {
  readonly filters: InventoryFilters;
  readonly searchControl: ReactNode;
  readonly showFilters: boolean;
  readonly onChange: (filters: InventoryFilters) => void;
}

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "stock_level", label: "Niveau de stock" },
  { value: "name", label: "Nom" },
  { value: "price", label: "Prix" },
];

export function InventoryFiltersBar({
  filters,
  onChange,
  searchControl,
  showFilters,
}: InventoryFiltersBarProps) {
  const [priceOpen, setPriceOpen] = useState(false);
  const [localMin, setLocalMin] = useState(filters.minPrice?.toString() ?? "");
  const [localMax, setLocalMax] = useState(filters.maxPrice?.toString() ?? "");

  const activeCount =
    countActiveFilters(filters) + Number(Boolean(filters.search));

  const { data: units } = useUnits();

  function set(patch: Partial<InventoryFilters>) {
    onChange({ ...filters, ...patch });
  }

  // L'unité filtrée vient d'être retirée de la liste : le filtre tombe avec elle
  useEffect(() => {
    if (filters.unit && units && !units.includes(filters.unit)) {
      onChange({ ...filters, unit: undefined });
    }
  }, [filters, units, onChange]);

  function setAvailability(value: boolean | undefined) {
    if (value) return false;
    if (value === undefined) return true;
    return undefined;
  }

  function setAvailabilityValue(filter: boolean | undefined) {
    if (filter) return "Disponibles";
    if (filter === undefined) return "Disponibilité";
    return "Indisponibles";
  }

  function applyPrice() {
    const min = localMin === "" ? undefined : Number.parseFloat(localMin);
    const max = localMax === "" ? undefined : Number.parseFloat(localMax);
    set({ minPrice: min, maxPrice: max });
    setPriceOpen(false);
  }

  function clearPrice() {
    setLocalMin("");
    setLocalMax("");
    set({ minPrice: undefined, maxPrice: undefined });
    setPriceOpen(false);
  }

  function resetAll() {
    setLocalMin("");
    setLocalMax("");
    onChange(DEFAULT_FILTERS);
  }

  const hasPriceFilter =
    filters.minPrice !== undefined || filters.maxPrice !== undefined;

  return (
    <div className="grid gap-2">
      <div className="grid gap-2 lg:flex lg:flex-wrap lg:items-center">
        {searchControl}
        <div
          className={cn(
            "flex flex-wrap items-center gap-2",
            !showFilters && "hidden sm:flex",
          )}
        >
          <div
            className="flex flex-wrap gap-1 rounded-xl bg-secondary-fixed p-1"
            role="group"
            aria-label="État du stock"
          >
            {(
              [
                { value: undefined, label: "Tous" },
                { value: "low_stock", label: "Stock faible" },
                { value: "out_of_stock", label: "Rupture" },
              ] as const
            ).map(({ value, label }) => (
              <Button
                type="button"
                key={label}
                variant="ghost"
                aria-pressed={
                  filters.stockStatus === value && !filters.lowStock
                }
                className="min-h-11 rounded-lg aria-pressed:border-primary aria-pressed:bg-card aria-pressed:text-primary"
                onClick={() => set({ stockStatus: value, lowStock: undefined })}
              >
                {label}
              </Button>
            ))}
          </div>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            Unité
            <select
              value={filters.unit ?? ""}
              className="min-h-11 rounded-lg border border-herbier-field bg-background px-2"
              onChange={(event) =>
                set({
                  unit: (event.target.value || undefined) as
                    | UnitType
                    | undefined,
                })
              }
            >
              <option value="">Toutes</option>
              {units?.map((value) => (
                <option key={value} value={value}>
                  {inventoryUnitLabel(value)}
                </option>
              ))}
            </select>
          </label>

          {/* ── Reset all ────────────────────────────────────────────────────── */}
          {activeCount > 0 && (
            <Button
              onClick={resetAll}
              className="flex items-center gap-1.5 min-h-11 px-3 rounded-lg text-sm text-gray-600 hover:text-gray-600 transition-colors"
              variant="outline"
            >
              <X className="h-3.5 w-3.5" />
              Réinitialiser les filtres
              <Badge
                variant="destructive"
                className="h-4 min-w-4 px-1 text-[10px] rounded-full"
              >
                {activeCount}
              </Badge>
            </Button>
          )}
        </div>
      </div>
      <div
        className={cn(
          "flex flex-wrap items-center gap-2",
          !showFilters && "hidden sm:flex",
        )}
      >
        {/* ── Sort ─────────────────────────────────────────────────────────── */}
        <div className="flex items-center gap-2">
          <Select
            value={`${filters.sortBy}:${filters.order}`}
            onValueChange={(v) => {
              const [sortBy, order] = v.split(":") as [SortOption, SortOrder];
              set({ sortBy, order });
            }}
          >
            <SelectTrigger
              aria-label="Tri des produits"
              className="min-h-11 gap-1.5 text-sm border-herbier-field w-auto"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-gray-400" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.flatMap((opt) => [
                <SelectItem key={`${opt.value}:ASC`} value={`${opt.value}:ASC`}>
                  {opt.label} ↑
                </SelectItem>,
                <SelectItem
                  key={`${opt.value}:DESC`}
                  value={`${opt.value}:DESC`}
                >
                  {opt.label} ↓
                </SelectItem>,
              ])}
            </SelectContent>
          </Select>
        </div>

        {/* ── Disponible ───────────────────────────────────────────────────── */}
        <Button
          onClick={() =>
            set({
              available: setAvailability(filters.available),
            })
          }
          className={cn(
            "flex items-center gap-2 min-h-11 px-3 rounded-lg border text-sm font-medium transition-all",
            filters.available === true &&
              "bg-accent border-primary text-primary",
            filters.available === false &&
              "bg-gray-100 border-gray-400 text-gray-600",
            filters.available === undefined &&
              "bg-white border-herbier-field text-gray-600 hover:border-gray-300",
          )}
        >
          <span
            className={cn(
              "h-2 w-2 rounded-full",
              filters.available === true && "bg-primary",
              filters.available === false && "bg-gray-400",
              filters.available === undefined && "bg-gray-300",
            )}
          />
          {setAvailabilityValue(filters.available)}
        </Button>

        {/* ── Prix ─────────────────────────────────────────────────────────── */}
        <Popover open={priceOpen} onOpenChange={setPriceOpen}>
          <PopoverTrigger asChild>
            <button
              className={cn(
                "flex items-center gap-2 min-h-11 px-3 rounded-lg border text-sm font-medium transition-all",
                hasPriceFilter
                  ? "bg-accent border-primary text-primary"
                  : "bg-white border-herbier-field text-gray-600 hover:border-gray-300",
              )}
            >
              Prix
              {hasPriceFilter ? (
                <span className="text-xs">
                  {filters.minPrice ?? "0"} – {filters.maxPrice ?? "∞"} TND
                </span>
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-gray-400" />
              )}
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-64 p-4" align="start">
            <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 mb-3">
              Fourchette de prix (TND)
            </p>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                min={0}
                placeholder="Min"
                value={localMin}
                onChange={(e) => setLocalMin(e.target.value)}
                className="h-8 text-sm"
              />
              <span className="text-gray-400 text-sm">–</span>
              <Input
                type="number"
                min={0}
                placeholder="Max"
                value={localMax}
                onChange={(e) => setLocalMax(e.target.value)}
                className="h-8 text-sm"
              />
            </div>
            <div className="flex gap-2 mt-3">
              <Button
                size="sm"
                onClick={applyPrice}
                className="flex-1 bg-primary hover:bg-primary/90 text-white h-8"
              >
                Appliquer
              </Button>
              {hasPriceFilter && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={clearPrice}
                  className="h-8"
                >
                  Effacer
                </Button>
              )}
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}
