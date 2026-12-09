"use client";

import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";
import { PAGE_SIZE_BOUQUET } from "@/types/bouquet";
import type { Bouquet } from "@/types/bouquet";
import { Flower2 } from "lucide-react";
import Image from "next/image";
import { BouquetStatusBadge } from "./BouquetStatusBadge";

interface Props {
  bouquets: Bouquet[];
  total: number;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onEdit: (bouquet: Bouquet) => void;
  onAvailabilityChange: (bouquet: Bouquet) => void;
}

function Identity({ bouquet }: { bouquet: Bouquet }) {
  const image = bouquet.images?.thumbnail ?? bouquet.images?.main;
  return (
    <div className="flex min-w-0 items-center gap-3">
      <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted text-muted-foreground">
        {image ? (
          <Image
            src={image}
            alt=""
            width={56}
            height={56}
            className="size-full object-cover"
          />
        ) : (
          <Flower2 aria-hidden className="size-5" />
        )}
      </div>
      <div className="min-w-0">
        <p className="break-words font-semibold">{bouquet.name}</p>
        <p className="line-clamp-2 break-words text-sm text-muted-foreground">
          {bouquet.description}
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
    <div className="flex flex-wrap gap-2 lg:justify-end">
      <Button
        type="button"
        variant="outline"
        className="min-h-11 rounded-full"
        aria-label={`Modifier ${bouquet.name}`}
        onClick={() => onEdit(bouquet)}
      >
        Modifier
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="min-h-11 rounded-full"
        aria-label={`${action} · ${bouquet.name}`}
        onClick={() => onAvailabilityChange(bouquet)}
      >
        {action}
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
  return (
    <>
      <ul
        className="grid gap-3 sm:grid-cols-2 lg:hidden"
        aria-label="Catalogue des bouquets"
      >
        {bouquets.map((bouquet) => (
          <li
            key={bouquet.id}
            className="min-w-0 space-y-3 rounded-xl border bg-card p-4"
          >
            <Identity bouquet={bouquet} />
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="text-sm text-muted-foreground">
                {bouquet.category?.name ?? "Sans catégorie"}
              </p>
              <Price bouquet={bouquet} />
            </div>
            <Composition bouquet={bouquet} />
            <div className="flex flex-wrap items-center gap-2">
              <BouquetStatusBadge status={bouquet.status} />
              {bouquet.sameDayDelivery && (
                <span className="text-xs text-muted-foreground">
                  Jour même configuré
                </span>
              )}
            </div>
            <Actions
              bouquet={bouquet}
              onEdit={onEdit}
              onAvailabilityChange={onAvailabilityChange}
            />
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto rounded-xl border bg-card lg:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-muted">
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
                  className="px-3 py-4 font-medium last:text-right"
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
                <td className="p-3">
                  {bouquet.sameDayDelivery ? "Oui" : "Non"}
                </td>
                <td className="p-3">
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
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        <p>
          {(page - 1) * PAGE_SIZE_BOUQUET + 1}–
          {Math.min(page * PAGE_SIZE_BOUQUET, total)} sur {total} bouquet
          {total > 1 ? "s" : ""}
        </p>
        {totalPages > 1 && (
          <nav
            aria-label="Pages des bouquets"
            className="flex items-center gap-2"
          >
            <Button
              type="button"
              variant="outline"
              className="min-h-11 rounded-full"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
            >
              Précédent
            </Button>
            <span>
              Page {page} / {totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 rounded-full"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
            >
              Suivant
            </Button>
          </nav>
        )}
      </div>
    </>
  );
}
