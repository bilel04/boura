"use client";

import Image from "next/image";
import { Loader2, Pencil, Power, PowerOff, Tag } from "lucide-react";
import type { Category } from "@/types/category";

interface CategoriesGridProps {
  readonly categories: Category[];
  readonly onDeactivate: (category: Category) => void;
  readonly onActivate: (category: Category) => void;
  readonly onSelect: (category: Category) => void;
  readonly onEdit: (category: Category) => void;
  readonly loadingId: string | null;
}

interface CategoryCardProps {
  readonly category: Category;
  readonly onDeactivate: (category: Category) => void;
  readonly onActivate: (category: Category) => void;
  readonly onSelect: (category: Category) => void;
  readonly onEdit: (category: Category) => void;
  readonly isLoading: boolean;
}

function CategoryCard({ category, onDeactivate, onActivate, onSelect, onEdit, isLoading }: CategoryCardProps) {
  return (
    <div className="group relative rounded-xl border bg-white overflow-hidden hover:shadow-md transition-shadow duration-200">
      {/* Invisible full-card button — catches clicks on every pixel except the action button */}
      <button
        type="button"
        onClick={() => onSelect(category)}
        className="absolute inset-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-400"
        aria-label={`Voir les bouquets de ${category.name}`}
      />

      {/* Image — pointer-events-none so clicks fall through to the full-card button */}
      <div className="relative w-full aspect-[4/3] bg-gray-100 overflow-hidden pointer-events-none">
        {category.imageUrl ? (
          <Image
            src={category.imageUrl}
            alt={category.name}
            fill
            className="object-cover group-hover:scale-105 transition-transform duration-300"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-teal-50 to-teal-100">
            <Tag className="h-10 w-10 text-teal-300" />
          </div>
        )}

        {/* Inactive badge */}
        {!category.isActive && (
          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-xs font-medium bg-gray-800/70 text-white backdrop-blur-sm">
            Inactif
          </span>
        )}
      </div>

      {/* Action buttons — z-10 siblings of the full-card button, NOT nested inside it */}
      <div className="absolute top-2 right-2 z-10 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
        <button
          type="button"
          onClick={() => onEdit(category)}
          className="cursor-pointer p-1.5 rounded-lg bg-white/90 backdrop-blur-sm text-gray-400 hover:text-[#277475] hover:bg-teal-50 transition-all duration-150"
          title="Modifier la catégorie"
        >
          <Pencil className="h-4 w-4" />
        </button>
        {category.isActive ? (
          <button
            type="button"
            onClick={() => onDeactivate(category)}
            disabled={isLoading}
            className="cursor-pointer p-1.5 rounded-lg bg-white/90 backdrop-blur-sm text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed"
            title="Désactiver la catégorie"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin text-gray-400" />
            ) : (
              <PowerOff className="h-4 w-4" />
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onActivate(category)}
            disabled={isLoading}
            className="cursor-pointer p-1.5 rounded-lg bg-white/90 backdrop-blur-sm text-gray-400 hover:text-green-600 hover:bg-green-50 transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed"
            title="Activer la catégorie"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin text-gray-400" />
            ) : (
              <Power className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {/* Content — pointer-events-none so clicks fall through to the full-card button */}
      <div className="p-4 pointer-events-none">
        <h3 className="font-semibold text-gray-900 truncate">{category.name}</h3>

        {category.description && (
          <p className="mt-1 text-xs text-gray-500 line-clamp-2">
            {category.description}
          </p>
        )}

        <div className="mt-3 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-teal-50 text-teal-700 border border-teal-100">
            <span className="h-1.5 w-1.5 rounded-full bg-teal-500 inline-block" />
            {category.bouquetCount} bouquet{category.bouquetCount === 1 ? "" : "s"}
          </span>
        </div>
      </div>
    </div>
  );
}

export function CategoriesGrid({
  categories,
  onDeactivate,
  onActivate,
  onSelect,
  onEdit,
  loadingId,
}: CategoriesGridProps) {
  if (categories.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <div className="rounded-full bg-gray-100 p-4 mb-4">
          <Tag className="h-8 w-8 text-gray-400" />
        </div>
        <p className="text-sm font-medium text-gray-600">Aucune catégorie trouvée</p>
        <p className="mt-1 text-xs text-gray-400">Essayez de modifier vos filtres</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {categories.map((category, index) => (
        <div
          key={category.id}
          className="animate-fade-in-scale"
          style={{ animationDelay: `${index * 40}ms` }}
        >
          <CategoryCard
            category={category}
            onDeactivate={onDeactivate}
            onActivate={onActivate}
            onSelect={onSelect}
            onEdit={onEdit}
            isLoading={loadingId === category.id}
          />
        </div>
      ))}
    </div>
  );
}
