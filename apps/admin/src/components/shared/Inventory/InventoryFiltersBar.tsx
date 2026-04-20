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
  InventoryFilters,
  SortOption,
  SortOrder,
} from "@/types/inventory";
import { AlertTriangle, ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { useState } from "react";

interface InventoryFiltersBarProps {
  readonly filters: InventoryFilters;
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
}: InventoryFiltersBarProps) {
  const [priceOpen, setPriceOpen] = useState(false);
  const [localMin, setLocalMin] = useState(filters.minPrice?.toString() ?? "");
  const [localMax, setLocalMax] = useState(filters.maxPrice?.toString() ?? "");

  const activeCount = countActiveFilters(filters);

  function set(patch: Partial<InventoryFilters>) {
    onChange({ ...filters, ...patch });
  }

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
    <div className="flex flex-wrap items-center gap-3">
      {/* ── Sort ─────────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-2">
        <Select
          value={`${filters.sortBy}:${filters.order}`}
          onValueChange={(v) => {
            const [sortBy, order] = v.split(":") as [SortOption, SortOrder];
            set({ sortBy, order });
          }}
        >
          <SelectTrigger className="h-9 gap-1.5 text-sm border-gray-200 w-auto">
            <SlidersHorizontal className="h-3.5 w-3.5 text-gray-400" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SORT_OPTIONS.flatMap((opt) => [
              <SelectItem key={`${opt.value}:ASC`} value={`${opt.value}:ASC`}>
                {opt.label} ↑
              </SelectItem>,
              <SelectItem key={`${opt.value}:DESC`} value={`${opt.value}:DESC`}>
                {opt.label} ↓
              </SelectItem>,
            ])}
          </SelectContent>
        </Select>
      </div>

      {/* ── Séparateur ───────────────────────────────────────────────────── */}
      <div className="h-5 w-px bg-gray-200" />

      {/* ── Disponible ───────────────────────────────────────────────────── */}
      <Button
        onClick={() =>
          set({
            available: setAvailability(filters.available),
          })
        }
        className={cn(
          "flex items-center gap-2 h-9 px-3 rounded-lg border text-sm font-medium transition-all",
          filters.available === true &&
            "bg-[#eaf1ec] border-[#2d5f3f] text-[#2d5f3f]",
          filters.available === false &&
            "bg-gray-100 border-gray-400 text-gray-600",
          filters.available === undefined &&
            "bg-white border-gray-200 text-gray-600 hover:border-gray-300",
        )}
      >
        <span
          className={cn(
            "h-2 w-2 rounded-full",
            filters.available === true && "bg-[#2d5f3f]",
            filters.available === false && "bg-gray-400",
            filters.available === undefined && "bg-gray-300",
          )}
        />
        {setAvailabilityValue(filters.available)}
      </Button>

      {/* ── Stock faible ─────────────────────────────────────────────────── */}
      <Button
        onClick={() => set({ lowStock: filters.lowStock ? undefined : true })}
        className={cn(
          "flex items-center gap-2 h-9 px-3 rounded-lg border text-sm font-medium transition-all",
          filters.lowStock
            ? "bg-red-50 border-red-300 text-red-600"
            : "bg-white border-gray-200 text-gray-600 hover:border-gray-300",
        )}
      >
        <AlertTriangle
          className={cn(
            "h-3.5 w-3.5",
            filters.lowStock ? "text-red-500" : "text-gray-400",
          )}
        />
        Stock faible
      </Button>

      {/* ── Prix ─────────────────────────────────────────────────────────── */}
      <Popover open={priceOpen} onOpenChange={setPriceOpen}>
        <PopoverTrigger asChild>
          <button
            className={cn(
              "flex items-center gap-2 h-9 px-3 rounded-lg border text-sm font-medium transition-all",
              hasPriceFilter
                ? "bg-[#eaf1ec] border-[#2d5f3f] text-[#2d5f3f]"
                : "bg-white border-gray-200 text-gray-600 hover:border-gray-300",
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
              className="flex-1 bg-[#2d5f3f] hover:bg-[#234d32] text-white h-8"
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

      {/* ── Reset all ────────────────────────────────────────────────────── */}
      {activeCount > 0 && (
        <Button
          onClick={resetAll}
          className="flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm text-gray-600 hover:text-gray-600 transition-colors"
          variant="outline"
        >
          <X className="h-3.5 w-3.5" />
          Réinitialiser
          <Badge
            variant="destructive"
            className="h-4 min-w-4 px-1 text-[10px] rounded-full"
          >
            {activeCount}
          </Badge>
        </Button>
      )}
    </div>
  );
}
