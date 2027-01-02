"use client";

import { useRef, useState } from "react";
import type { FormEvent, RefObject } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, X } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Form } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { PreviewDialog } from "@/components/shared/Preview/PreviewDialog";
import { SaveError } from "@/components/shared/SaveError";
import { useUnsavedForm } from "@/components/shared/Settings/SettingsNavigation";
import { UnsavedIndicator } from "@/components/shared/UnsavedIndicator";
import { hasBouquetChanges } from "@/lib/bouquet-changes";
import { compositionLines, savedSource, type PreviewSource } from "@/lib/preview";
import { describeSaveError } from "@/lib/save-error";
import {
  createBouquetSchema,
  type CreateBouquetDto,
  type CreateBouquetInput,
} from "@/schemas/bouquet.schema";
import { useUpdateBouquet } from "@/queries/bouquets";
import type { Bouquet } from "@/types/bouquet";
import { BouquetInfoFields } from "./BouquetInfoFields";
import type { PhotoState } from "./ImageUploadField";

interface EditBouquetDrawerProps {
  readonly bouquet: Bouquet;
  readonly triggerRef: RefObject<HTMLButtonElement | null>;
  readonly onClose: () => void;
}

// Les champs vides arrivent en null
function toFormValues(bouquet: Bouquet): CreateBouquetInput {
  return {
    name: bouquet.name,
    description: bouquet.description,
    categoryId: bouquet.categoryId,
    colorIds: bouquet.colors?.map((color) => color.id) ?? [],
    price: bouquet.price ?? undefined,
    compareAtPrice: bouquet.compareAtPrice ?? undefined,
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

  const title = useRef<HTMLHeadingElement>(null);
  const [photo, setPhoto] = useState<PhotoState>("empty");
  const [photoBlocked, setPhotoBlocked] = useState(0);
  const [localPhoto, setLocalPhoto] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewSource | null>(null);
  const previewTrigger = useRef<HTMLButtonElement>(null);
  // Le bouquet tel qu'ouvert : un rafraîchissement n'en change rien
  const [origin] = useState(() => toFormValues(bouquet));

  const form = useForm<CreateBouquetInput, unknown, CreateBouquetDto>({
    resolver: zodResolver(createBouquetSchema),
    defaultValues: origin,
  });

  const values = useWatch({ control: form.control });
  const unsavedPhoto = photo === "pending" || photo === "uploading";
  const dirty =
    unsavedPhoto || hasBouquetChanges(origin, values as CreateBouquetInput);
  const requestClose = useUnsavedForm({
    dirty,
    busy: locked,
    close() {
      mutation.reset();
      onClose();
    },
    title,
  });

  // La saisie telle qu'elle est, sans validation ; la composition reste celle du bouquet ouvert
  function openPreview() {
    const input = form.getValues();
    const main = input.images?.main;
    const saved = savedSource(bouquet);
    setPreview({
      ...saved,
      name: input.name,
      description: input.description,
      status: input.status ?? saved.status,
      price: input.price ?? null,
      compareAtPrice: input.compareAtPrice,
      badge: input.badge,
      isFeatured: input.isFeatured === true,
      sameDayDelivery: input.sameDayDelivery === true,
      categoryId: input.categoryId,
      colorIds: input.colorIds ?? [],
      compositions: compositionLines(bouquet),
      images: main
        ? [main, ...(input.images?.gallery ?? [])]
        : localPhoto
          ? [localPhoto]
          : [],
      photoPending: unsavedPhoto,
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current) return;
    mutation.reset();
    if (unsavedPhoto) {
      setPhotoBlocked((count) => count + 1);
      return;
    }
    void form.handleSubmit(handleSubmit)(event);
  }

  function handleSubmit(dto: CreateBouquetDto) {
    if (locked.current) return;
    locked.current = true;
    // Les compositions passent par leurs endpoints dédiés
    const { compositions: _compositions, ...fields } = dto;
    mutation.mutate(
      {
        ...fields,
        // Un statut inchangé n'est pas renvoyé : le stock a pu le modifier entre-temps
        status: fields.status === origin.status ? undefined : fields.status,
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

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) requestClose();
      }}
    >
      <DialogContent
        data-dialog-over-toasts
        data-guarded-form
        showCloseButton={false}
        restoreFocusTo={triggerRef}
        className="top-0 right-0 left-auto flex h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none bg-card p-0 sm:max-w-[520px]"
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 sm:px-5">
          <DialogTitle
            ref={title}
            tabIndex={-1}
            className="break-words font-heading text-xl text-primary outline-none sm:text-2xl"
          >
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
            onClick={requestClose}
          >
            <X aria-hidden className="size-5" />
          </Button>
        </header>
        <Form {...form}>
          <form
            onSubmit={submit}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
              <fieldset
                className="grid min-w-0 gap-3"
                disabled={mutation.isPending}
              >
                <legend className="sr-only">Informations du bouquet</legend>
                <BouquetInfoFields
                  form={form}
                  onPhotoState={setPhoto}
                  onLocalPhoto={setLocalPhoto}
                  photoBlocked={photoBlocked}
                />
              </fieldset>
            </div>
            {mutation.isError && <SaveError error={mutation.error} />}
            <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
              <UnsavedIndicator visible={dirty} />
              <Button
                ref={previewTrigger}
                type="button"
                variant="outline"
                className="min-h-11 rounded-full text-primary max-sm:w-full"
                onClick={openPreview}
                disabled={mutation.isPending}
              >
                <Eye aria-hidden className="size-4" />
                Prévisualiser
              </Button>
              <Button
                type="button"
                variant="neutral"
                className="min-h-11 rounded-full"
                onClick={requestClose}
                disabled={mutation.isPending}
              >
                Annuler
              </Button>
              <Button
                type="submit"
                className="min-h-11 flex-1 rounded-full aria-disabled:opacity-50 sm:flex-none"
                aria-disabled={mutation.isPending}
              >
                {mutation.isPending
                  ? "Enregistrement…"
                  : mutation.isError && describeSaveError(mutation.error).retry
                    ? "Réessayer"
                    : "Enregistrer"}
              </Button>
            </footer>
          </form>
        </Form>
        {preview && (
          <PreviewDialog source={preview} onClose={() => setPreview(null)} restoreFocusTo={previewTrigger} />
        )}
      </DialogContent>
    </Dialog>
  );
}
