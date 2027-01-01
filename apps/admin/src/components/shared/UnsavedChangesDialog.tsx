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
  // Semaine type des créneaux : le texte nomme ce qui attend
  slots: {
    title: "Abandonner les modifications\u00a0?",
    text: "Vos modifications n’ont pas encore été enregistrées",
    stay: "Continuer la saisie",
    leave: "Abandonner les modifications",
    variant: "destructiveOutline",
  },
  // Confirmation restée sans réponse : on ne sait pas si elle est enregistrée
  pageUncertain: {
    title: "Quitter cette confirmation\u00a0?",
    text: "La commande est peut-être déjà confirmée. Vérifiez sa fiche avant toute nouvelle confirmation. Si vous quittez, cette saisie sera perdue.",
    stay: "Rester sur la page",
    leave: "Quitter la page",
    variant: "neutral",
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
  pending,
}: {
  readonly kind: keyof typeof COPY;
  readonly open: boolean;
  readonly onStay: () => void;
  readonly onLeave: () => void;
  readonly onCloseAutoFocus: (event: Event) => void;
  /** Ce qui n'est pas enregistré (créneaux). */
  readonly pending?: string;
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
        <AlertDialogDescription>
          {kind === "slots" ? `${copy.text} : ${pending}. Si vous quittez cette page, elles seront perdues.` : copy.text}
        </AlertDialogDescription>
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
