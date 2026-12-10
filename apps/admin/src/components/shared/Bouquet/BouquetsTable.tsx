"use client";

import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";
import { PAGE_SIZE_BOUQUET } from "@/types/bouquet";
import type { Bouquet } from "@/types/bouquet";
import {
  ChevronLeft,
  ChevronRight,
  Flower2,
  Pencil,
  Power,
  Truck,
} from "lucide-react";
import Image from "next/image";
import { BouquetStatusBadge } from "./BouquetStatusBadge";

interface Props {
  bouquets: Bouquet[];
  total: number;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onEdit: (bouquet: Bouquet, trigger: HTMLButtonElement) => void;
  onAvailabilityChange: (bouquet: Bouquet) => void;
}

function Identity({
  bouquet,
  mobile = false,
}: {
  bouquet: Bouquet;
  mobile?: boolean;
}) {
  const image = bouquet.images?.thumbnail ?? bouquet.images?.main;
  return (
    <div className="flex min-w-0 items-center gap-3">
      <div className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-t-full rounded-b-lg bg-[var(--secondary-container)] text-primary">
        {image ? (
          <Image
            src={image}
            alt=""
            width={44}
            height={44}
            className="size-full object-cover"
          />
        ) : (
          <Flower2 aria-hidden className="size-5" />
        )}
      </div>
      <div className="min-w-0">
        <p className="break-words font-semibold">{bouquet.name}</p>
        <p className="line-clamp-2 break-words text-sm text-muted-foreground">
          {mobile
            ? (bouquet.category?.name ?? "Sans catégorie")
            : bouquet.description}
        </p>
      </div>
    </div>
  );
}

function Price({ bouquet }: { bouquet: Bouquet }) {
  const price =
    bouquet.effectivePrice ??
    bouquet.price ??
    bouquet.calculatedPrice ??
    (bouquet.compositions.length > 0
      ? bouquet.compositions.reduce(
          (sum, line) => sum + Number(line.product.price) * line.quantity,
          0,
        )
      : undefined);
  const original =
    bouquet.compareAtPrice == null ? undefined : Number(bouquet.compareAtPrice);
  return (
    <div className="whitespace-nowrap tabular-nums">
      <p className="font-semibold text-primary">
        {price === undefined ? "Prix à renseigner" : formatPrice(price)}
      </p>
      {original !== undefined &&
        price !== undefined &&
        original > Number(price) && (
          <del
            aria-label={`Ancien prix ${formatPrice(original)}`}
            className="text-sm text-muted-foreground"
          >
            {formatPrice(original)}
          </del>
        )}
      {bouquet.badge && (
        <p className="whitespace-normal break-words text-xs text-muted-foreground">
          {bouquet.badge}
        </p>
      )}
    </div>
  );
}

function Composition({ bouquet }: { bouquet: Bouquet }) {
  const visible = bouquet.compositions.slice(0, 3);
  return (
    <p className="break-words text-sm text-muted-foreground">
      {visible.length
        ? visible
            .map((line) => `${line.quantity} × ${line.product.name}`)
            .join(" · ")
        : "Sans composition"}
      {bouquet.compositions.length > visible.length &&
        ` · +${bouquet.compositions.length - visible.length}`}
    </p>
  );
}

function Actions({
  bouquet,
  onEdit,
  onAvailabilityChange,
}: Pick<Props, "onEdit" | "onAvailabilityChange"> & { bouquet: Bouquet }) {
  const action =
    bouquet.status === "out_of_stock"
      ? "Rendre disponible"
      : "Mettre en rupture";
  return (
    <div className="flex shrink-0 items-center justify-end gap-2">
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="size-11 rounded-lg text-primary"
        aria-label={`Modifier ${bouquet.name}`}
        title="Modifier le bouquet"
        onClick={(event) => onEdit(bouquet, event.currentTarget)}
      >
        <Pencil aria-hidden className="size-4" />
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="size-11 rounded-lg text-primary"
        aria-label={`${action} · ${bouquet.name}`}
        title={action}
        onClick={() => onAvailabilityChange(bouquet)}
      >
        <Power aria-hidden className="size-4" />
      </Button>
    </div>
  );
}

export function BouquetsTable({
  bouquets,
  total,
  page,
  totalPages,
  onPageChange,
  onEdit,
  onAvailabilityChange,
}: Props) {
  const firstPage = Math.max(1, Math.min(page - 1, totalPages - 2));
  const visiblePages = Array.from(
    { length: Math.min(3, totalPages) },
    (_, index) => firstPage + index,
  );

  return (
    <div className="lg:rounded-2xl lg:border lg:bg-card">
      <ul
        className="grid gap-3 sm:grid-cols-2 lg:hidden"
        aria-label="Catalogue des bouquets"
      >
        {bouquets.map((bouquet) => (
          <li
            key={bouquet.id}
            className="min-w-0 space-y-2 rounded-xl border bg-card p-3.5"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <Identity bouquet={bouquet} mobile />
              <Price bouquet={bouquet} />
            </div>
            <Composition bouquet={bouquet} />
            {bouquet.sameDayDelivery && (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Truck aria-hidden className="size-4" />
                Jour même configuré
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <BouquetStatusBadge status={bouquet.status} />
              <Actions
                bouquet={bouquet}
                onEdit={onEdit}
                onAvailabilityChange={onAvailabilityChange}
              />
            </div>
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b text-xs text-muted-foreground">
            <tr>
              {[
                "Bouquet",
                "Catégorie",
                "Composition",
                "Prix de vente",
                "Disponibilité",
                "Jour même",
                "Actions",
              ].map((label) => (
                <th
                  scope="col"
                  key={label}
                  className="px-3 py-3 font-medium last:text-right"
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {bouquets.map((bouquet) => (
              <tr key={bouquet.id}>
                <td className="p-3">
                  <Identity bouquet={bouquet} />
                </td>
                <td className="p-3">{bouquet.category?.name ?? "—"}</td>
                <td className="p-3">
                  <Composition bouquet={bouquet} />
                </td>
                <td className="p-3">
                  <Price bouquet={bouquet} />
                </td>
                <td className="p-3">
                  <BouquetStatusBadge status={bouquet.status} />
                </td>
                <td className="whitespace-nowrap p-3">
                  <span className="inline-flex items-center gap-1.5">
                    {bouquet.sameDayDelivery && (
                      <Truck aria-hidden className="size-4" />
                    )}
                    {bouquet.sameDayDelivery ? "Oui" : "Non"}
                  </span>
                </td>
                <td className="w-px p-3">
                  <Actions
                    bouquet={bouquet}
                    onEdit={onEdit}
                    onAvailabilityChange={onAvailabilityChange}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm text-muted-foreground lg:border-t lg:px-3">
        <p>
          {(page - 1) * PAGE_SIZE_BOUQUET + 1}–
          {Math.min(page * PAGE_SIZE_BOUQUET, total)} sur {total} bouquet
          {total > 1 ? "s" : ""}
        </p>
        {totalPages > 1 && (
          <nav
            aria-label="Pages des bouquets"
            className="flex items-center gap-1.5"
          >
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-11"
              aria-label="Page précédente"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
            >
              <ChevronLeft aria-hidden className="size-4" />
            </Button>
            {visiblePages.map((number) => (
              <Button
                key={number}
                type="button"
                variant="outline"
                size="icon"
                className="size-11 aria-[current=page]:border-primary aria-[current=page]:bg-[var(--secondary-container)] aria-[current=page]:text-primary"
                aria-label={`Page ${number}`}
                aria-current={page === number ? "page" : undefined}
                onClick={() => onPageChange(number)}
              >
                {number}
              </Button>
            ))}
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-11"
              aria-label="Page suivante"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
            >
              <ChevronRight aria-hidden className="size-4" />
            </Button>
          </nav>
        )}
      </div>
    </div>
  );
}
