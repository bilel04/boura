"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const COPY = {
  form: {
    title: "Abandonner les modifications\u00a0?",
    text: "Vos modifications n’ont pas encore été enregistrées. Si vous quittez cette fenêtre, elles seront perdues.",
    stay: "Continuer la saisie",
    leave: "Abandonner les modifications",
    variant: "destructiveOutline",
  },
  page: {
    title: "Abandonner les modifications\u00a0?",
    text: "Vos modifications n’ont pas encore été enregistrées. Si vous quittez cette page, elles seront perdues. L’acompte encaissé ne change pas.",
    stay: "Continuer la saisie",
    leave: "Abandonner les modifications",
    variant: "destructiveOutline",
  },
  // Création restée sans réponse : le bouquet existe peut-être
  uncertain: {
    title: "Quitter cette saisie\u00a0?",
    text: "Le bouquet est peut-être déjà créé. Vérifiez la liste avant de le ressaisir. Si vous quittez, cette saisie ne sera plus visible.",
    stay: "Garder la saisie ouverte",
    leave: "Quitter et voir la liste",
    variant: "neutral",
  },
} as const;

export function UnsavedChangesDialog({
  kind,
  open,
  onStay,
  onLeave,
  onCloseAutoFocus,
}: {
  readonly kind: keyof typeof COPY;
  readonly open: boolean;
  readonly onStay: () => void;
  readonly onLeave: () => void;
  readonly onCloseAutoFocus: (event: Event) => void;
}) {
  const copy = COPY[kind];
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onStay()}>
      <AlertDialogContent
        className="data-[size=default]:max-w-[calc(100%-2rem)] data-[size=default]:sm:max-w-[490px]"
        onCloseAutoFocus={onCloseAutoFocus}
        // Échap et clic à côté valent « rester »
        onOverlayClick={onStay}
      >
        <AlertDialogTitle className="text-2xl text-primary">
          {copy.title}
        </AlertDialogTitle>
        <AlertDialogDescription>{copy.text}</AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogAction
            variant={copy.variant}
            className="min-h-11 rounded-full whitespace-normal"
            onClick={onLeave}
          >
            {copy.leave}
          </AlertDialogAction>
          <AlertDialogCancel
            variant="default"
            className="min-h-11 rounded-full"
          >
            {copy.stay}
          </AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
