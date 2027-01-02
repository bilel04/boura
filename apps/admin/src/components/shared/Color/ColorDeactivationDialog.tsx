"use client";

import { Notice } from "@/components/shared/Notice";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useLinkedBouquets } from "@/queries/bouquets";
import type { Color } from "@/types/color";
import { RotateCcw } from "lucide-react";
import Link from "next/link";

const NAMES_SHOWN = 3;

interface Props {
  readonly color: Color;
  readonly near?: Color;
  readonly pending: boolean;
  /** Le refus de l'API, si un bouquet a pris la couleur entre-temps. */
  readonly error?: string;
  readonly onClose: () => void;
  readonly onConfirm: () => void;
}

/** Avant de désactiver : qui porte la couleur. Sans réponse, rien ne se désactive. */
export function ColorDeactivationDialog({ color, near, pending, error, onClose, onConfirm }: Props) {
  const linked = useLinkedBouquets({ colorId: color.id });
  const total = linked.data?.pages[0]?.total;
  const names = linked.data?.pages[0]?.data.slice(0, NAMES_SHOWN) ?? [];
  const blocked = Boolean(error) || (total ?? 0) > 0;
  const title = blocked
    ? "Désactivation impossible pour l’instant"
    : `Désactiver « ${color.name} » ?`;

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <AlertDialogContent className="bg-herbier-canvas">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-heading text-xl text-primary">
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="w-full space-y-3 text-left">
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden
                  className="size-8 shrink-0 rounded-full border border-herbier-field"
                  style={{ backgroundColor: color.hex }}
                />
                <div className="min-w-0">
                  <p className="break-words font-semibold text-foreground">
                    {color.name} · <span className="font-mono">{color.hex}</span>
                  </p>
                  {near && (
                    <p className="break-words">
                      À ne pas confondre avec {near.name} · {near.hex}
                    </p>
                  )}
                </div>
              </div>
              {error ? (
                <Notice tone="ochre">{error}</Notice>
              ) : linked.isError ? (
                <Notice
                  tone="red"
                  action={
                    <Button type="button" variant="outline" className="min-h-11 shrink-0" onClick={() => void linked.refetch()}>
                      <RotateCcw aria-hidden /> Réessayer
                    </Button>
                  }
                >
                  <p className="font-semibold">Nombre de bouquets indisponible</p>
                  <p>La couleur reste active tant que son impact n’est pas connu.</p>
                </Notice>
              ) : total === undefined ? (
                <p role="status">Vérification des bouquets…</p>
              ) : total === 0 ? (
                <>
                  <p role="status" className="font-semibold text-foreground">0 bouquet concerné</p>
                  <p>Elle ne sera plus proposée pour les bouquets. Vous pourrez la réactiver.</p>
                </>
              ) : (
                <>
                  <p role="status" className="font-semibold text-foreground">
                    {total > 1 ? `${total} bouquets portent cette couleur` : "1 bouquet porte cette couleur"}
                  </p>
                  <ul className="list-disc pl-5">
                    {names.map((bouquet) => (
                      <li key={bouquet.id} className="break-words">
                        {bouquet.name}
                        {bouquet.status === "retired" && " (retiré)"}
                      </li>
                    ))}
                    {total > names.length && <li>et {total - names.length} autre{total - names.length > 1 ? "s" : ""}</li>}
                  </ul>
                  <p>Retirez-la d’abord de {total > 1 ? "ces bouquets" : "ce bouquet"}.</p>
                </>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending} className="min-h-11 rounded-full">
            {blocked ? "Compris" : "Garder"}
          </AlertDialogCancel>
          {blocked ? (
            <Button asChild className="min-h-11 rounded-full">
              <Link href={`/bouquets?color=${color.id}`}>Voir les bouquets</Link>
            </Button>
          ) : (
            total === 0 && !linked.isError && (
              <Button
                type="button"
                variant="destructive"
                disabled={pending || linked.isFetching}
                onClick={onConfirm}
                className="min-h-11 rounded-full"
              >
                {pending ? "Enregistrement…" : "Désactiver"}
              </Button>
            )
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
