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

interface Props {
  name: string;
  kind: "category" | "color";
  activate: boolean;
  pending: boolean;
  error?: string;
  onClose: () => void;
  onConfirm: () => void;
  onShowBouquets?: () => void;
}

export function CatalogAvailabilityDialog({
  name,
  kind,
  activate,
  pending,
  error,
  onClose,
  onConfirm,
  onShowBouquets,
}: Props) {
  const verb = activate ? "Activer" : "Désactiver";
  const title = error
    ? activate
      ? "Activation impossible"
      : "Désactivation impossible"
    : `${verb} « ${name} » ?`;
  const description = activate
    ? kind === "category"
      ? "Cette catégorie pourra de nouveau être proposée sur la vitrine."
      : "Cette couleur sera de nouveau proposée pour les bouquets."
    : kind === "category"
      ? "Cette catégorie sera retirée de la vitrine. Vous pourrez la réactiver."
      : "Cette couleur sera retirée des choix du catalogue. Vous pourrez la réactiver.";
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
          {error ? (
            <AlertDialogDescription asChild>
              <div>
                <Notice tone="ochre" className="text-left">{error}</Notice>
              </div>
            </AlertDialogDescription>
          ) : (
            <AlertDialogDescription>{description}</AlertDialogDescription>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel
            disabled={pending}
            className="min-h-11 rounded-full"
          >
            {error ? "Compris" : "Garder"}
          </AlertDialogCancel>
          {error ? (
            onShowBouquets && (
              <Button
                type="button"
                className="min-h-11 rounded-full"
                onClick={onShowBouquets}
              >
                Voir les bouquets
              </Button>
            )
          ) : (
            <Button
              type="button"
              variant={activate ? "default" : "destructive"}
              disabled={pending}
              onClick={onConfirm}
              className="min-h-11 rounded-full"
            >
              {pending ? "Enregistrement…" : verb}
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
