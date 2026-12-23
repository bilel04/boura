"use client";

import { useRef } from "react";
import type { RefObject } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Form } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import {
  createBouquetSchema,
  type CreateBouquetDto,
  type CreateBouquetInput,
} from "@/schemas/bouquet.schema";
import { useUpdateBouquet } from "@/queries/bouquets";
import type { Bouquet } from "@/types/bouquet";
import { BouquetInfoFields } from "./BouquetInfoFields";

interface EditBouquetDrawerProps {
  readonly bouquet: Bouquet;
  readonly triggerRef: RefObject<HTMLButtonElement | null>;
  readonly onClose: () => void;
}

// Les colonnes decimal arrivent en chaînes, et les champs vides en null
function toFormValues(bouquet: Bouquet): CreateBouquetInput {
  return {
    name: bouquet.name,
    description: bouquet.description,
    categoryId: bouquet.categoryId,
    colorIds: bouquet.colors?.map((color) => color.id) ?? [],
    price: bouquet.price == null ? undefined : Number(bouquet.price),
    compareAtPrice:
      bouquet.compareAtPrice == null
        ? undefined
        : Number(bouquet.compareAtPrice),
    badge: bouquet.badge ?? "",
    status: bouquet.status,
    sameDayDelivery: bouquet.sameDayDelivery === true,
    isFeatured: bouquet.isFeatured === true,
    images: {
      main: bouquet.images?.main ?? undefined,
      gallery: bouquet.images?.gallery ?? undefined,
      thumbnail: bouquet.images?.thumbnail ?? undefined,
    },
    compositions: [],
  };
}

export function EditBouquetDrawer({
  bouquet,
  triggerRef,
  onClose,
}: EditBouquetDrawerProps) {
  const locked = useRef(false);
  const mutation = useUpdateBouquet(bouquet.id);

  const form = useForm<CreateBouquetInput, unknown, CreateBouquetDto>({
    resolver: zodResolver(createBouquetSchema),
    defaultValues: toFormValues(bouquet),
  });

  function handleSubmit(dto: CreateBouquetDto) {
    if (locked.current) return;
    locked.current = true;
    // Les compositions passent par leurs endpoints dédiés
    const { compositions: _compositions, ...fields } = dto;
    mutation.mutate(
      {
        ...fields,
        // Un statut inchangé n'est pas renvoyé : le stock a pu le modifier entre-temps
        status: fields.status === bouquet.status ? undefined : fields.status,
        // Un champ vidé doit effacer la valeur enregistrée, pas la conserver
        price: fields.price ?? null,
        compareAtPrice: fields.compareAtPrice ?? null,
      },
      {
        onSettled: () => {
          locked.current = false;
        },
        onSuccess: (updated) => {
          toast.success(`"${updated.name}" mis à jour avec succès`);
          mutation.reset();
          onClose();
        },
      },
    );
  }

  function handleClose() {
    if (locked.current) return;
    mutation.reset();
    onClose();
  }

  const errorMessage = mutation.isError
    ? mutation.error instanceof Error
      ? mutation.error.message
      : "Une erreur est survenue."
    : null;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
    >
      <DialogContent
        data-dialog-over-toasts
        showCloseButton={false}
        restoreFocusTo={triggerRef}
        className="top-0 right-0 left-auto flex h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none bg-card p-0 sm:max-w-[520px]"
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 sm:px-5">
          <DialogTitle className="break-words font-heading text-xl text-primary sm:text-2xl">
            Modifier « {bouquet.name} »
          </DialogTitle>
          <DialogDescription className="sr-only">
            Informations et prix du bouquet.
          </DialogDescription>
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="size-11 rounded-lg text-primary"
            aria-label="Fermer"
            disabled={mutation.isPending}
            onClick={handleClose}
          >
            <X aria-hidden className="size-5" />
          </Button>
        </header>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
              <fieldset
                className="grid min-w-0 gap-3"
                disabled={mutation.isPending}
              >
                <legend className="sr-only">Informations du bouquet</legend>
                <BouquetInfoFields form={form} />
              </fieldset>
            </div>
            {errorMessage && (
              <p
                role="alert"
                className="shrink-0 border-t bg-error-container px-4 py-2 text-sm text-on-error-container sm:px-5"
              >
                {errorMessage}
              </p>
            )}
            <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
              <Button
                type="button"
                variant="outline"
                className="min-h-11 rounded-full"
                onClick={handleClose}
                disabled={mutation.isPending}
              >
                Annuler
              </Button>
              <Button
                type="submit"
                className="min-h-11 flex-1 rounded-full sm:flex-none"
                disabled={mutation.isPending}
              >
                {mutation.isPending ? "Enregistrement…" : "Enregistrer"}
              </Button>
            </footer>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
