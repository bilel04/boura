"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";
import type { FormEventHandler, ReactNode, RefObject } from "react";

interface PaymentSheetProps {
  title: string;
  description: string;
  open?: boolean;
  /** Sur ordinateur, un volet à droite au lieu d'une fenêtre centrée. */
  side?: boolean;
  /** Un appui à côté ne ferme pas : la saisie ne se perd pas sur un geste involontaire. */
  keepOnOutside?: boolean;
  pending: boolean;
  triggerRef?: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  footer: ReactNode;
  children: ReactNode;
}

export function PaymentSheet({
  title,
  description,
  open = true,
  keepOnOutside,
  side,
  pending,
  triggerRef,
  onClose,
  onSubmit,
  footer,
  children,
}: PaymentSheetProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Pendant l'envoi, un refus ne doit pas partir avec la fenêtre
        if (!next && !pending) onClose();
      }}
    >
      <DialogContent
        data-dialog-over-toasts
        showCloseButton={false}
        restoreFocusTo={triggerRef}
        onInteractOutside={keepOnOutside ? (event) => event.preventDefault() : undefined}
        className={cn(
          "flex max-h-[92dvh] flex-col gap-0 overflow-hidden bg-card p-0 max-sm:inset-x-0 max-sm:top-auto max-sm:bottom-0 max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-t-2xl max-sm:rounded-b-none sm:max-w-md",
          side && "sm:top-0 sm:right-0 sm:left-auto sm:h-dvh sm:max-h-dvh sm:translate-x-0 sm:translate-y-0 sm:rounded-none",
        )}
      >
        <header className="flex shrink-0 items-start justify-between gap-2 border-b px-4 py-3 sm:px-5">
          <div>
            <DialogTitle className="font-heading text-xl text-primary">
              {title}
            </DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-11 shrink-0 rounded-lg text-primary"
            aria-label="Fermer"
            onClick={onClose}
            disabled={pending}
          >
            <X aria-hidden className="size-5" />
          </Button>
        </header>
        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 space-y-3 overflow-y-auto overscroll-contain p-4 sm:px-5">
            {children}
          </div>
          <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
            {footer}
          </footer>
        </form>
      </DialogContent>
    </Dialog>
  );
}
