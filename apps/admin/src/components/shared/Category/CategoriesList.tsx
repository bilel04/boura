"use client";

import Image from "next/image";
import { Loader2, Pencil, Power, PowerOff, Tag } from "lucide-react";
import type { Category } from "@/types/category";

interface CategoriesListProps {
  readonly categories: Category[];
  readonly onDeactivate: (category: Category) => void;
  readonly onActivate: (category: Category) => void;
  readonly onSelect: (category: Category) => void;
  readonly onEdit: (category: Category) => void;
  readonly loadingId: string | null;
}

interface CategoryRowProps {
  readonly category: Category;
  readonly index: number;
  readonly onDeactivate: (category: Category) => void;
  readonly onActivate: (category: Category) => void;
  readonly onSelect: (category: Category) => void;
  readonly onEdit: (category: Category) => void;
  readonly isLoading: boolean;
}

function CategoryRow({ category, index, onDeactivate, onActivate, onSelect, onEdit, isLoading }: CategoryRowProps) {
  return (
    <div
      className="relative flex items-center border-b last:border-0 animate-fade-in-up hover:bg-gray-50 transition-colors"
      style={{ animationDelay: `${index * 30}ms` }}
    >
      {/* Invisible full-row button — catches clicks on every pixel except the action button */}
      <button
        type="button"
        onClick={() => onSelect(category)}
        className="absolute inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-400"
        aria-label={`Voir les bouquets de ${category.name}`}
      />

      {/* Content — pointer-events-none so clicks fall through to the full-row button */}
      <div className="flex flex-1 items-center gap-4 px-5 py-4 min-w-0 pointer-events-none">
        {/* Thumbnail */}
        <div className="relative h-12 w-12 flex-shrink-0 rounded-lg overflow-hidden bg-gradient-to-br from-teal-50 to-teal-100">
          {category.imageUrl ? (
            <Image
              src={category.imageUrl}
              alt={category.name}
              fill
              className="object-cover"
              sizes="48px"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Tag className="h-5 w-5 text-teal-300" />
            </div>
          )}
        </div>

        {/* Name + slug */}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-gray-900 truncate">{category.name}</p>
          <p className="text-xs text-gray-400 truncate">{category.slug}</p>
        </div>

        {/* Description */}
        <div className="hidden md:block flex-1 min-w-0">
          <p className="text-xs text-gray-500 truncate">
            {category.description ?? "—"}
          </p>
        </div>

        {/* Bouquet count */}
        <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-teal-50 text-teal-700 border border-teal-100 flex-shrink-0">
          <span className="h-1.5 w-1.5 rounded-full bg-teal-500 inline-block" />
          {category.bouquetCount} bouquet{category.bouquetCount === 1 ? "" : "s"}
        </span>

        {/* Status */}
        <span
          className={`hidden sm:inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium flex-shrink-0 ${
            category.isActive
              ? "bg-green-50 text-green-700"
              : "bg-gray-100 text-gray-500"
          }`}
        >
          {category.isActive ? "Actif" : "Inactif"}
        </span>
      </div>

      {/* Actions — wrapper pointer-events-none so padding falls through, buttons pointer-events-auto */}
      <div className="flex items-center gap-1 flex-shrink-0 px-4 pointer-events-none">
        <button
          type="button"
          onClick={() => onEdit(category)}
          className="cursor-pointer relative z-10 p-2 rounded-md text-gray-400 hover:text-[#277475] hover:bg-teal-50 transition-colors pointer-events-auto"
          title="Modifier la catégorie"
        >
          <Pencil className="h-4 w-4" />
        </button>
        {category.isActive ? (
          <button
            type="button"
            onClick={() => onDeactivate(category)}
            disabled={isLoading}
            className="cursor-pointer relative z-10 p-2 rounded-md text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed pointer-events-auto"
            title="Désactiver la catégorie"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <PowerOff className="h-4 w-4" />
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onActivate(category)}
            disabled={isLoading}
            className="relative z-10 p-2 rounded-md text-gray-400 hover:text-green-600 hover:bg-green-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed pointer-events-auto"
            title="Activer la catégorie"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Power className="h-4 w-4" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}

export function CategoriesList({
  categories,
  onDeactivate,
  onActivate,
  onSelect,
  onEdit,
  loadingId,
}: CategoriesListProps) {
  if (categories.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center rounded-xl border bg-white">
        <div className="rounded-full bg-gray-100 p-4 mb-4">
          <Tag className="h-8 w-8 text-gray-400" />
        </div>
        <p className="text-sm font-medium text-gray-600">Aucune catégorie trouvée</p>
        <p className="mt-1 text-xs text-gray-400">Essayez de modifier vos filtres</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border bg-white overflow-hidden">
      {/* Header */}
      <div className="hidden sm:flex items-center gap-4 px-5 py-3 border-b bg-gray-50">
        <div className="w-12 flex-shrink-0" />
        <span className="flex-1 text-xs font-semibold uppercase tracking-wider text-gray-400">
          Catégorie
        </span>
        <span className="hidden md:block flex-1 text-xs font-semibold uppercase tracking-wider text-gray-400">
          Description
        </span>
        <span className="w-28 text-xs font-semibold uppercase tracking-wider text-gray-400">
          Bouquets
        </span>
        <span className="w-16 text-xs font-semibold uppercase tracking-wider text-gray-400">
          Statut
        </span>
        <span className="w-20" />
      </div>

      {categories.map((category, index) => (
        <CategoryRow
          key={category.id}
          category={category}
          index={index}
          onDeactivate={onDeactivate}
          onActivate={onActivate}
          onSelect={onSelect}
          onEdit={onEdit}
          isLoading={loadingId === category.id}
        />
      ))}
    </div>
  );
}
