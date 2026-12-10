"use client";

import { Button } from "@/components/ui/button";
import type { Category, ViewMode } from "@/types/category";
import { Flower2 } from "lucide-react";
import Image from "next/image";
import { CatalogItemActions, CatalogStatus } from "../CatalogControls";

interface Props {
  categories: Category[];
  mode: ViewMode;
  checkingId: string | null;
  onSelect: (category: Category) => void;
  onEdit: (category: Category) => void;
  onAvailability: (category: Category) => void;
}

function CategoryIcon({ imageUrl }: { imageUrl?: string | null }) {
  return (
    <div className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-t-full rounded-b-lg bg-[var(--secondary-container)] text-primary">
      {imageUrl ? (
        <Image
          src={imageUrl}
          alt=""
          fill
          sizes="44px"
          className="object-cover"
        />
      ) : (
        <Flower2 aria-hidden className="size-5" />
      )}
    </div>
  );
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

  function actions(category: Category) {
    return (
      <CatalogItemActions
        name={category.name}
        active={category.isActive}
        checking={checkingId === category.id}
        busy={checkingId !== null}
        onEdit={() => onEdit(category)}
        onAvailability={() => onAvailability(category)}
      />
    );
  }

  function bouquetCount(category: Category, compact = false) {
    return (
      <Button
        type="button"
        variant="link"
        className="min-h-11 px-0"
        aria-label={`Voir les bouquets de ${category.name} · ${category.bouquetCount}`}
        onClick={() => onSelect(category)}
      >
        {category.bouquetCount}
        {!compact && (category.bouquetCount === 1 ? " bouquet" : " bouquets")}
      </Button>
    );
  }

  return (
    <>
      <ul
        aria-label="Catégories du catalogue"
        className={
          grid
            ? "grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
            : "grid gap-2.5 lg:hidden"
        }
      >
        {categories.map((category) => (
          <li
            key={category.id}
            className="grid min-w-0 gap-2 rounded-2xl border bg-card p-3.5"
          >
            <div
              className={
                grid
                  ? "flex min-w-0 items-center gap-3"
                  : "flex flex-wrap items-center justify-between gap-x-2"
              }
            >
              {grid && <CategoryIcon imageUrl={category.imageUrl} />}
              <div className="min-w-0">
                <h2
                  className={`break-words font-semibold ${grid ? "font-heading text-lg" : ""}`}
                >
                  {category.name}
                </h2>
                {category.description && (
                  <p className="line-clamp-2 break-words text-sm text-muted-foreground">
                    {category.description}
                  </p>
                )}
                {grid && bouquetCount(category)}
              </div>
              {!grid && bouquetCount(category)}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CatalogStatus active={category.isActive} />
              {actions(category)}
            </div>
          </li>
        ))}
      </ul>
      {!grid && (
        <div className="hidden overflow-x-auto rounded-2xl border bg-card lg:block">
          <table
            aria-label="Catégories du catalogue"
            className="w-full text-left text-sm"
          >
            <thead className="border-b text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-3 font-medium">
                  Catégorie
                </th>
                <th scope="col" className="px-3 py-3 text-right font-medium">
                  Bouquets
                </th>
                <th scope="col" className="px-3 py-3 font-medium">
                  Statut
                </th>
                <th scope="col" className="px-3 py-3 font-medium">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {categories.map((category) => (
                <tr key={category.id}>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2.5">
                      <CategoryIcon imageUrl={category.imageUrl} />
                      <div className="min-w-0">
                        <p className="break-words font-semibold">
                          {category.name}
                        </p>
                        {category.description && (
                          <p className="line-clamp-2 text-xs text-muted-foreground">
                            {category.description}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2 text-right">
                    {bouquetCount(category, true)}
                  </td>
                  <td className="px-3 py-2">
                    <CatalogStatus active={category.isActive} />
                  </td>
                  <td className="px-3 py-2">{actions(category)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
