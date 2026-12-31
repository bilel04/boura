"use client";

import { Pagination } from "@/components/shared/Pagination";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";
import { PAGE_SIZE_BOUQUET } from "@/types/bouquet";
import type { Bouquet } from "@/types/bouquet";
import {
  Eye,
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
  onPageChange: (page: number) => void;
  onEdit: (bouquet: Bouquet, trigger: HTMLButtonElement) => void;
  onPreview: (bouquet: Bouquet, trigger: HTMLButtonElement) => void;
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
    (bouquet.compositions.length > 0
      ? bouquet.compositions.reduce(
          (sum, line) => sum + line.product.price * line.quantity,
          0,
        )
      : undefined);
  // L'API renvoie 0 pour un prix inconnu : le site dit alors « Prix sur demande »
  const onRequest = !price;
  const original =
    bouquet.compareAtPrice == null ? undefined : bouquet.compareAtPrice;
  return (
    <div className="whitespace-nowrap tabular-nums">
      <p className="font-semibold text-primary">
        {onRequest ? "Prix sur demande" : formatPrice(price)}
      </p>
      {original !== undefined &&
        !onRequest &&
        original > price && (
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
  onPreview,
  onAvailabilityChange,
}: Pick<Props, "onEdit" | "onPreview" | "onAvailabilityChange"> & { bouquet: Bouquet }) {
  const action =
    bouquet.status === "retired"
      ? "Remettre en vente"
      : "Retirer de la vente";
  return (
    <div className="flex shrink-0 items-center justify-end gap-2">
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="size-11 rounded-lg text-primary"
        aria-label={`Prévisualiser ${bouquet.name}`}
        title="Prévisualiser le bouquet"
        data-preview={bouquet.id}
        onClick={(event) => onPreview(bouquet, event.currentTarget)}
      >
        <Eye aria-hidden className="size-4" />
      </Button>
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
  onPageChange,
  onEdit,
  onPreview,
  onAvailabilityChange,
}: Props) {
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
                onPreview={onPreview}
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
                  className={`px-3 py-3 font-medium last:text-right${label === "Prix de vente" ? " text-right" : ""}`}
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
                <td className="p-3 text-right">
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
                    onPreview={onPreview}
                    onAvailabilityChange={onAvailabilityChange}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={page} total={total} pageSize={PAGE_SIZE_BOUQUET} noun="bouquet"
        label="Pages des bouquets" onPageChange={onPageChange} />
    </div>
  );
}
