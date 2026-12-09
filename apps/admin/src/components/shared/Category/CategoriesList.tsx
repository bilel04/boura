"use client";

import { Button } from "@/components/ui/button";
import type { Category, ViewMode } from "@/types/category";
import { Tag } from "lucide-react";
import Image from "next/image";

interface Props {
  categories: Category[];
  mode: ViewMode;
  checkingId: string | null;
  onSelect: (category: Category) => void;
  onEdit: (category: Category) => void;
  onAvailability: (category: Category) => void;
}

export function CategoriesList({
  categories,
  mode,
  checkingId,
  onSelect,
  onEdit,
  onAvailability,
}: Props) {
  const grid = mode === "grid";

  return (
    <ul
      aria-label="Catégories du catalogue"
      className={
        grid ? "grid gap-3 sm:grid-cols-2 xl:grid-cols-3" : "space-y-2"
      }
    >
      {categories.map((category) => (
        <li
          key={category.id}
          className={`min-w-0 gap-3 rounded-xl border bg-card p-4 ${grid ? "grid" : "grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"}`}
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted text-muted-foreground">
              {category.imageUrl ? (
                <Image
                  src={category.imageUrl}
                  alt=""
                  fill
                  sizes="56px"
                  className="object-cover"
                />
              ) : (
                <Tag aria-hidden className="size-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="break-words font-semibold">{category.name}</h2>
              {category.description && (
                <p className="line-clamp-2 break-words text-sm text-muted-foreground">
                  {category.description}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span>
                  {category.bouquetCount} bouquet
                  {category.bouquetCount !== 1 ? "s" : ""}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${category.isActive ? "bg-accent text-primary" : "bg-muted text-muted-foreground"}`}
                >
                  {category.isActive ? "Actif" : "Inactif"}
                </span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 rounded-full"
              aria-label={`Voir les bouquets de ${category.name}`}
              onClick={() => onSelect(category)}
            >
              Bouquets
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="min-h-11 rounded-full"
              aria-label={`Modifier ${category.name}`}
              onClick={() => onEdit(category)}
            >
              Modifier
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="min-h-11 rounded-full"
              disabled={checkingId !== null}
              aria-label={`${category.isActive ? "Désactiver" : "Activer"} ${category.name}`}
              onClick={() => onAvailability(category)}
            >
              {checkingId === category.id
                ? "Vérification…"
                : category.isActive
                  ? "Désactiver"
                  : "Activer"}
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
