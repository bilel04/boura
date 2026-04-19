"use client";

import { InventoryCategory, SortOption } from "@/types/inventory";
import { SlidersHorizontal } from "lucide-react";

interface InventoryFiltersBarProps {
  sortBy: SortOption;
  onSortChange: (s: SortOption) => void;
}

const CATEGORIES: { value: InventoryCategory; label: string }[] = [
  { value: "all", label: "Tous les articles" },
  { value: "fresh_flowers", label: "Fleurs Fraîches" },
  { value: "greenery", label: "Verdure" },
  { value: "vases", label: "Vases" },
  { value: "packaging", label: "Emballage" },
];

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "stock_level", label: "Niveau de stock" },
  { value: "name", label: "Nom" },
  { value: "price", label: "Prix" },
  { value: "category", label: "Catégorie" },
];

export function InventoryFiltersBar({
  sortBy,
  onSortChange,
}: InventoryFiltersBarProps) {
  return (
    <div className="flex items-center justify-between gap-4 flex-wrap">
      {/* Sort dropdown */}
      <div className="flex items-center gap-2 text-sm font-medium text-[#2d5f3f]">
        <SlidersHorizontal className="h-4 w-4" />
        <span className="text-gray-500">Trier par :</span>
        <select
          value={sortBy}
          onChange={(e) => onSortChange(e.target.value as SortOption)}
          className="border-none bg-transparent font-semibold text-[#2d5f3f] cursor-pointer focus:outline-none"
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}