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
import { CatalogAvailabilityDialog } from "../CatalogAvailabilityDialog";
import { ColorDrawer } from "./ColorDrawer";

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

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-3xl text-primary">Couleurs</h1>
        <Button
          type="button"
          className="min-h-11 rounded-full"
          onClick={() => setDraft({ color: null })}
        >
          Nouvelle couleur
        </Button>
      </header>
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
        <ul aria-label="Couleurs du catalogue" className="grid gap-2">
          {colors.map((color) => (
            <li
              key={color.id}
              className="grid min-w-0 gap-3 rounded-xl border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="size-11 shrink-0 rounded-full border"
                  style={{ backgroundColor: color.hex }}
                  aria-hidden
                />
                <div className="min-w-0">
                  <h2 className="break-words font-semibold">{color.name}</h2>
                  <div className="flex flex-wrap gap-x-2 gap-y-1 text-sm text-muted-foreground">
                    <code className="font-mono">{color.hex}</code>
                    <span>Ordre {color.displayOrder}</span>
                    <span>
                      {color.bouquetCount} bouquet
                      {color.bouquetCount !== 1 ? "s" : ""}
                    </span>
                  </div>
                </div>
                <span
                  className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${color.isActive ? "bg-accent text-primary" : "bg-muted text-muted-foreground"}`}
                >
                  {color.isActive ? "Actif" : "Inactif"}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 rounded-full"
                  aria-label={`Modifier ${color.name}`}
                  onClick={() => setDraft({ color })}
                >
                  Modifier
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-11 rounded-full"
                  aria-label={`${color.isActive ? "Désactiver" : "Activer"} ${color.name}`}
                  onClick={() => {
                    setError("");
                    setTarget(color);
                  }}
                >
                  {color.isActive ? "Désactiver" : "Activer"}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {draft && (
        <ColorDrawer open color={draft.color} onClose={() => setDraft(null)} />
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
    </div>
  );
}
