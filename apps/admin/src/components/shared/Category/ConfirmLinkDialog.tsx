"use client";

import { Link2, Unlink } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { shownUrl } from "@/lib/client-site";

interface ConfirmLinkDialogProps {
  readonly open: boolean;
  readonly from: string;
  readonly to: string;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
  readonly onCloseAutoFocus: (event: Event) => void;
}

export function ConfirmLinkDialog({
  open,
  from,
  to,
  onCancel,
  onConfirm,
  onCloseAutoFocus,
}: ConfirmLinkDialogProps) {
  const rows = [
    { label: "Ancienne adresse", slug: from, Icon: Unlink, tone: "bg-muted" },
    { label: "Nouvelle adresse", slug: to, Icon: Link2, tone: "bg-primary/5" },
  ];
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <AlertDialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto data-[size=default]:max-w-[calc(100%-2rem)] data-[size=default]:sm:max-w-[470px]"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <AlertDialogTitle className="text-2xl text-primary">
          Changer le lien de la page&nbsp;?
        </AlertDialogTitle>
        <dl className="grid gap-2">
          {rows.map(({ label, slug, Icon, tone }) => (
            <div key={label} className={`flex gap-2 rounded-xl p-3 ${tone}`}>
              <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-sm font-semibold break-all">
                  {shownUrl(slug)}
                </dd>
              </div>
            </div>
          ))}
        </dl>
        <AlertDialogDescription>
          L’ancien lien affichera « Occasion introuvable », avec d’autres
          propositions. Il n’y a pas de redirection : pensez à renvoyer le
          nouveau lien là où vous avez partagé l’ancien.
        </AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel className="min-h-11 rounded-full">
            Revenir à la saisie
          </AlertDialogCancel>
          <AlertDialogAction
            className="min-h-11 rounded-full whitespace-normal"
            onClick={onConfirm}
          >
            Enregistrer avec le nouveau lien
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
