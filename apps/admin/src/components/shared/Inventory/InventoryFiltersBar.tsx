"use client";

import { Segmented } from "@/components/shared/Segmented";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  MenuOption,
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
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  ListFilter,
  Ruler,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useEffect, useId, useState } from "react";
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
  const activeCount =
    countActiveFilters(filters) + Number(Boolean(filters.search));

  const { data: units } = useUnits();
  const unitId = useId();

  function set(patch: Partial<InventoryFilters>) {
    onChange({ ...filters, ...patch });
  }

  // L'unité filtrée vient d'être retirée de la liste : le filtre tombe avec elle
  useEffect(() => {
    if (filters.unit && units && !units.includes(filters.unit)) {
      onChange({ ...filters, unit: undefined });
    }
  }, [filters, units, onChange]);

  return (
    <div className="grid gap-2 lg:flex lg:flex-wrap lg:items-center">
      {searchControl}
      <div
        className={cn(
          "flex flex-wrap items-center gap-2",
          !showFilters && "hidden sm:flex",
        )}
      >
        <Segmented
          label="État du stock"
          options={[[undefined, "Tous"], ["low_stock", "Stock faible"], ["out_of_stock", "Rupture"]] as const}
          value={filters.lowStock ? null : filters.stockStatus}
          onChange={(stockStatus) => set({ stockStatus, lowStock: undefined })}
        />
        <div className="flex min-h-11 items-center gap-2 text-sm">
          <label htmlFor={unitId}>Unité</label>
          <Select
            value={filters.unit ?? "all"}
            onValueChange={(value) =>
              set({ unit: value === "all" ? undefined : (value as UnitType) })
            }
          >
            <SelectTrigger id={unitId} className="min-h-11 border-herbier-field">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                <MenuOption icon={ListFilter} label="Toutes" />
              </SelectItem>
              {units?.map((value) => (
                <SelectItem key={value} value={value}>
                  <MenuOption icon={Ruler} label={inventoryUnitLabel(value)} />
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <MoreFilters filters={filters} onChange={set} />
        {activeCount > 0 && (
          <Button type="button" variant="outline" onClick={() => onChange(DEFAULT_FILTERS)}>
            <X aria-hidden />
            Réinitialiser les filtres
            <span className="grid min-w-5 place-items-center rounded-full bg-destructive px-1 text-xs text-white">
              {activeCount}
            </span>
          </Button>
        )}
      </div>
    </div>
  );
}

/** Tri, disponibilité et prix : utiles de temps en temps, rangés derrière un bouton. */
function MoreFilters({ filters, onChange }: {
  readonly filters: InventoryFilters;
  readonly onChange: (patch: Partial<InventoryFilters>) => void;
}) {
  const [open, setOpen] = useState(false);
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const hasPrice = filters.minPrice !== undefined || filters.maxPrice !== undefined;
  const sorted = filters.sortBy !== DEFAULT_FILTERS.sortBy || filters.order !== DEFAULT_FILTERS.order;
  const count = Number(sorted) + Number(filters.available !== undefined) + Number(hasPrice);

  function toggle(next: boolean) {
    // Les champs repartent du filtre en cours, même s'il a été réinitialisé entre-temps
    if (next) {
      setMin(filters.minPrice?.toString() ?? "");
      setMax(filters.maxPrice?.toString() ?? "");
    }
    setOpen(next);
  }

  const price = (value: string) => (value === "" ? undefined : Number.parseFloat(value));

  return (
    <Popover open={open} onOpenChange={toggle}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          aria-label={count ? `Plus de filtres · ${count} actif${count > 1 ? "s" : ""}` : "Plus de filtres"}
        >
          <SlidersHorizontal aria-hidden />
          Plus de filtres
          {count > 0 && (
            <span aria-hidden className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground">{count}</span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="grid w-80 max-w-[calc(100vw-2rem)] gap-3 p-4" align="start" aria-label="Plus de filtres">
        <div className="grid gap-1.5">
          <p className="text-sm font-medium">Tri</p>
          <Select
            value={`${filters.sortBy}:${filters.order}`}
            onValueChange={(value) => {
              const [sortBy, order] = value.split(":") as [SortOption, SortOrder];
              onChange({ sortBy, order });
            }}
          >
            <SelectTrigger aria-label="Tri des produits" className="min-h-11 w-full border-herbier-field">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.flatMap((option) => [
                <SelectItem key={`${option.value}:ASC`} value={`${option.value}:ASC`}>
                  <MenuOption icon={ArrowUpNarrowWide} label={`${option.label} ↑`} />
                </SelectItem>,
                <SelectItem key={`${option.value}:DESC`} value={`${option.value}:DESC`}>
                  <MenuOption icon={ArrowDownWideNarrow} label={`${option.label} ↓`} />
                </SelectItem>,
              ])}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1.5">
          <p className="text-sm font-medium">Disponibilité en composition</p>
          <Segmented
            label="Disponibilité en composition"
            options={[[undefined, "Tous"], ["true", "Disponibles"], ["false", "Indisponibles"]] as const}
            value={filters.available === undefined ? undefined : filters.available ? "true" : "false"}
            onChange={(value) => onChange({ available: value === undefined ? undefined : value === "true" })}
            itemClassName="flex-auto px-2"
          />
        </div>
        <form
          className="grid gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            onChange({ minPrice: price(min), maxPrice: price(max) });
            setOpen(false);
          }}
        >
          <p className="text-sm font-medium">Prix (TND)</p>
          <div className="grid grid-cols-2 gap-2">
            <Input type="number" min={0} step="0.01" aria-label="Prix minimum" placeholder="Min" value={min}
              onChange={(event) => setMin(event.target.value)} className="min-h-11" />
            <Input type="number" min={0} step="0.01" aria-label="Prix maximum" placeholder="Max" value={max}
              onChange={(event) => setMax(event.target.value)} className="min-h-11" />
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            {hasPrice && (
              <Button type="button" variant="neutral" onClick={() => { setMin(""); setMax(""); onChange({ minPrice: undefined, maxPrice: undefined }); }}>
                Effacer les prix
              </Button>
            )}
            <Button type="submit">Appliquer les prix</Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}
