"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useActivateColor,
  useColors,
  useDeactivateColor,
} from "@/queries/colors";
import type { Color } from "@/types/color";
import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  CatalogHeader,
  CatalogItemActions,
  CatalogStatus,
} from "../CatalogControls";
import { CatalogAvailabilityDialog } from "../CatalogAvailabilityDialog";
import { ColorDrawer } from "./ColorDrawer";

function ColorSwatch({ hex }: { hex: string }) {
  return (
    <span
      aria-hidden
      className="inline-block size-8 shrink-0 rounded-full border border-herbier-field align-middle"
      style={{ backgroundColor: hex }}
    />
  );
}

function bouquetCount(color: Color) {
  return `${color.bouquetCount} ${color.bouquetCount === 1 ? "bouquet" : "bouquets"}`;
}

export function ColorsView() {
  const query = useColors();
  const activate = useActivateColor();
  const deactivate = useDeactivateColor();
  const [draft, setDraft] = useState<{ color: Color | null } | null>(null);
  const [target, setTarget] = useState<Color | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const locked = useRef(false);
  const term = search.trim().toLocaleLowerCase("fr");
  const colors = (query.data ?? []).filter((color) =>
    `${color.name} ${color.hex}`.toLocaleLowerCase("fr").includes(term),
  );
  const pending = activate.isPending || deactivate.isPending;

  async function confirmAvailability() {
    if (!target || locked.current) return;
    locked.current = true;
    try {
      if (target.isActive) {
        await deactivate.mutateAsync(target.id);
      } else {
        await activate.mutateAsync(target.id);
      }
      toast.success(target.isActive ? "Couleur désactivée" : "Couleur activée");
      setTarget(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de modifier la couleur.",
      );
    } finally {
      locked.current = false;
    }
  }

  function actions(color: Color) {
    return (
      <CatalogItemActions
        name={color.name}
        active={color.isActive}
        onEdit={() => setDraft({ color })}
        onAvailability={() => {
          setError("");
          setTarget(color);
        }}
      />
    );
  }

  return (
    <>
      <CatalogHeader
        title="Couleurs"
        action="Nouvelle couleur"
        onCreate={() => setDraft({ color: null })}
      />
      <main className="min-w-0 space-y-3 bg-herbier-canvas px-4 pt-2 pb-[calc(5rem+env(safe-area-inset-bottom))] sm:px-6 lg:pb-6">
        <Input
          aria-label="Rechercher une couleur"
          placeholder="Rechercher par nom ou code…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="min-h-11 border-herbier-field sm:max-w-xs"
        />
        {query.isPending ? (
          <div
            className="grid gap-3"
            role="status"
            aria-label="Chargement des couleurs"
          >
            {[0, 1, 2].map((row) => (
              <Skeleton className="h-16 rounded-xl" key={row} />
            ))}
          </div>
        ) : query.isError ? (
          <div className="rounded-xl border bg-card p-8 text-center">
            <p role="alert">Impossible de charger les couleurs.</p>
            <Button
              type="button"
              variant="outline"
              className="mt-3 min-h-11 rounded-full"
              onClick={() => query.refetch()}
            >
              Réessayer
            </Button>
          </div>
        ) : colors.length === 0 ? (
          <div className="rounded-xl border bg-card p-8 text-center">
            <h2 className="font-heading text-xl">
              {term ? "Aucun résultat" : "Aucune couleur"}
            </h2>
            <Button
              type="button"
              variant="outline"
              className="mt-3 min-h-11 rounded-full"
              onClick={() => (term ? setSearch("") : setDraft({ color: null }))}
            >
              {term ? "Réinitialiser les filtres" : "Créer une couleur"}
            </Button>
          </div>
        ) : (
          <>
            <ul
              aria-label="Couleurs du catalogue"
              className="grid gap-2.5 sm:grid-cols-2 lg:hidden"
            >
              {colors.map((color) => (
                <li
                  key={color.id}
                  className="grid min-w-0 gap-2 rounded-2xl border bg-card p-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <ColorSwatch hex={color.hex} />
                      <h2 className="break-words font-semibold">
                        {color.name}
                      </h2>
                    </div>
                    <code className="font-mono text-sm font-semibold">
                      {color.hex}
                    </code>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Ordre {color.displayOrder} · {bouquetCount(color)}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CatalogStatus active={color.isActive} />
                    {actions(color)}
                  </div>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto rounded-2xl border bg-card lg:block">
              <table
                aria-label="Couleurs du catalogue"
                className="w-full text-left text-sm"
              >
                <thead className="border-b text-xs text-muted-foreground">
                  <tr>
                    {[
                      "Pastille",
                      "Nom",
                      "Code",
                      "Ordre",
                      "Bouquets",
                      "Statut",
                      "Actions",
                    ].map((label) => (
                      <th
                        scope="col"
                        key={label}
                        className="px-3 py-3 font-medium"
                      >
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {colors.map((color) => (
                    <tr key={color.id}>
                      <td className="px-3 py-2">
                        <ColorSwatch hex={color.hex} />
                      </td>
                      <td className="break-words px-3 py-2 font-semibold">
                        {color.name}
                      </td>
                      <td className="px-3 py-2 font-mono">{color.hex}</td>
                      <td className="px-3 py-2 tabular-nums">
                        {color.displayOrder}
                      </td>
                      <td className="px-3 py-2 tabular-nums">
                        {color.bouquetCount}
                      </td>
                      <td className="px-3 py-2">
                        <CatalogStatus active={color.isActive} />
                      </td>
                      <td className="px-3 py-2">{actions(color)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {draft && (
          <ColorDrawer
            open
            color={draft.color}
            onClose={() => setDraft(null)}
          />
        )}
        {target && (
          <CatalogAvailabilityDialog
            name={target.name}
            kind="color"
            activate={!target.isActive}
            pending={pending}
            error={error || undefined}
            onClose={() => {
              if (!locked.current) setTarget(null);
            }}
            onConfirm={confirmAvailability}
          />
        )}
      </main>
    </>
  );
}
