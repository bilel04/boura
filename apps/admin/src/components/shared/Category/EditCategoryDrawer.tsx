"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerDescription,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  isSlug,
  SLUG_FORMAT,
  SLUG_REQUIRED,
  updateCategorySchema,
  type UpdateCategoryInput,
  type UpdateCategoryDto,
} from "@/schemas/category.schema";
import { useCategories, useUpdateCategory } from "@/queries/categories";
import {
  ImageUploadField,
  type PhotoState,
} from "@/components/shared/Bouquet/ImageUploadField";
import { SaveError } from "@/components/shared/SaveError";
import { useUnsavedForm } from "@/components/shared/Settings/SettingsNavigation";
import { UnsavedIndicator } from "@/components/shared/UnsavedIndicator";
import { ApiError } from "@/lib/api/axios";
import { describeSaveError } from "@/lib/save-error";
import type { Category } from "@/types/category";
import { CategoryLinkField } from "./CategoryLinkField";
import { ConfirmLinkDialog } from "./ConfirmLinkDialog";

interface EditCategoryDrawerProps {
  readonly category: Category | null;
  readonly onClose: () => void;
}

function toFormValues(category: Category | null) {
  return {
    name: category?.name ?? "",
    slug: category?.slug ?? "",
    description: category?.description ?? "",
    imageUrl: category?.imageUrl ?? "",
  };
}

export function EditCategoryDrawer({
  category,
  onClose,
}: EditCategoryDrawerProps) {
  const open = Boolean(category);
  const [photo, setPhoto] = useState<PhotoState>("empty");
  const [photoBlocked, setPhotoBlocked] = useState(0);
  const [confirming, setConfirming] = useState<UpdateCategoryDto | null>(null);
  const [refused, setRefused] = useState<{
    slug: string;
    message: string;
  } | null>(null);

  // La catégorie telle qu'ouverte : la recharger pendant la saisie n'efface rien
  const [opened, setOpened] = useState<{
    id: string | null;
    category: Category | null;
  }>({ id: category?.id ?? null, category });
  if ((category?.id ?? null) !== opened.id) {
    setOpened({
      id: category?.id ?? null,
      category: category ?? opened.category,
    });
    if (category) {
      setRefused(null);
      setConfirming(null);
      setPhoto("empty");
    }
  }
  const origin = opened.category;
  const saved = toFormValues(origin);

  const mutation = useUpdateCategory();
  const { data: categories } = useCategories();
  const locked = useRef(false);
  const title = useRef<HTMLHeadingElement>(null);
  const slugInput = useRef<HTMLInputElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const form = useForm<UpdateCategoryInput, unknown, UpdateCategoryDto>({
    resolver: zodResolver(updateCategorySchema),
    defaultValues: saved,
  });

  useEffect(() => {
    if (opened.id) {
      form.reset(toFormValues(opened.category));
    }
  }, [opened, form]);

  // Après un refus, le champ n'est de nouveau actif qu'au rendu suivant
  useEffect(() => {
    if (refused && !mutation.isPending && mutation.isError) {
      slugInput.current?.focus();
    }
  }, [refused, mutation.isPending, mutation.isError]);

  const values = useWatch({ control: form.control });
  const slug = values.slug ?? "";
  const unsavedPhoto = photo === "pending" || photo === "uploading";
  const dirty =
    open &&
    (unsavedPhoto ||
      (Object.keys(saved) as (keyof typeof saved)[]).some(
        (key) => (values[key] ?? "") !== saved[key],
      ));

  function close() {
    mutation.reset();
    onClose();
  }

  const requestClose = useUnsavedForm({
    dirty,
    busy: locked,
    close,
    title,
  });

  function takenMessage(value: string) {
    const other = categories?.find(
      (item) => item.id !== origin?.id && item.slug === value,
    );
    return other
      ? `Ce lien est déjà utilisé par la catégorie « ${other.name} ».`
      : null;
  }

  const slugError = !slug
    ? SLUG_REQUIRED
    : !isSlug(slug)
      ? SLUG_FORMAT
      : (takenMessage(slug) ??
        (refused?.slug === slug ? refused.message : null));

  function save(dto: UpdateCategoryDto) {
    if (!origin || locked.current) return;
    locked.current = true;
    const { slug: nextSlug, ...fields } = dto;
    mutation.mutate(
      {
        id: origin.id,
        dto: nextSlug === saved.slug ? fields : dto,
      },
      {
        onSettled: () => {
          locked.current = false;
        },
        onSuccess: (updated) => {
          toast.success(`"${updated.name}" mise à jour avec succès`);
          onClose();
        },
        onError: (error) => {
          if (!(error instanceof ApiError) || error.statusCode !== 409) return;
          setRefused({
            slug: nextSlug,
            message: takenMessage(nextSlug) ?? error.message,
          });
        },
      },
    );
  }

  function handleSubmit(dto: UpdateCategoryDto) {
    if (saved.slug && dto.slug !== saved.slug) setConfirming(dto);
    else save(dto);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current) return;
    mutation.reset();
    if (unsavedPhoto) {
      setPhotoBlocked((count) => count + 1);
      return;
    }
    if (slugError) {
      slugInput.current?.focus();
      return;
    }
    void form.handleSubmit(handleSubmit)(event);
  }

  const slugRefused =
    mutation.error instanceof ApiError && mutation.error.statusCode === 409;
  const failed = mutation.isError && !slugRefused;

  return (
    <Drawer
      open={open}
      onOpenChange={(v) => {
        if (!v) requestClose();
      }}
      // Vaul laisse le tiroir abaissé quand la fermeture est refusée
      onRelease={(_, stays) => {
        if (!stays && dirty && sheet.current) {
          sheet.current.style.transform = "translate3d(0, 0, 0)";
        }
      }}
    >
      <DrawerContent
        ref={sheet}
        data-guarded-form
        className="bg-herbier-canvas data-[vaul-drawer-direction=bottom]:max-h-[92dvh]"
      >
        <DrawerHeader className="mx-auto w-full max-w-md shrink-0 pb-2 text-left">
          <DrawerTitle
            ref={title}
            tabIndex={-1}
            className="text-2xl text-primary outline-none"
          >
            Modifier la catégorie
          </DrawerTitle>
          <DrawerDescription>{origin?.name}</DrawerDescription>
        </DrawerHeader>

        <Form {...form}>
          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 overflow-y-auto overscroll-contain">
              <fieldset
                disabled={mutation.isPending}
                className="mx-auto w-full max-w-md min-w-0 space-y-4 px-4 pb-4"
              >
                <legend className="sr-only">Informations de la catégorie</legend>
                <FormField
                  control={form.control}
                  name="imageUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Photo</FormLabel>
                      <ImageUploadField
                        // Une nouvelle ouverture oublie la photo à confirmer
                        key={origin?.id}
                        value={field.value}
                        onChange={field.onChange}
                        onClear={() => field.onChange("")}
                        onStateChange={setPhoto}
                        blocked={photoBlocked}
                        bucket="categories"
                        folder="categories"
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nom</FormLabel>
                      <FormControl>
                        <Input
                          className="min-h-11 border-herbier-field"
                          placeholder="Ex : Roses"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                      <p className="text-xs text-muted-foreground">
                        Affiché aux clients. Le changer ne modifie pas le lien
                        de la page.
                      </p>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="slug"
                  render={({ field }) => (
                    <CategoryLinkField
                      value={field.value ?? ""}
                      saved={saved.slug}
                      isActive={origin?.isActive ?? false}
                      error={slugError}
                      inputRef={slugInput}
                      onChange={field.onChange}
                      onRestore={() => {
                        field.onChange(saved.slug);
                        slugInput.current?.focus();
                      }}
                    />
                  )}
                />

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Ex : Bouquets à base de roses fraîches..."
                          className="resize-none border-herbier-field"
                          rows={3}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </fieldset>
            </div>
            {failed && <SaveError error={mutation.error} />}
            <footer className="shrink-0 border-t bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <div className="mx-auto flex w-full max-w-md flex-wrap justify-end gap-2">
                <div className="w-full">
                  <UnsavedIndicator visible={dirty} />
                </div>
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
                  ref={saveButton}
                  type="submit"
                  className="min-h-11 flex-1 rounded-full aria-disabled:opacity-50"
                  aria-disabled={mutation.isPending}
                >
                  {mutation.isPending
                    ? "Enregistrement…"
                    : failed && describeSaveError(mutation.error).retry
                      ? "Réessayer"
                      : "Enregistrer"}
                </Button>
              </div>
            </footer>
          </form>
        </Form>
      </DrawerContent>
      <ConfirmLinkDialog
        open={confirming !== null}
        from={saved.slug}
        to={confirming?.slug ?? slug}
        onCancel={() => setConfirming(null)}
        onConfirm={() => {
          const dto = confirming;
          setConfirming(null);
          if (dto) save(dto);
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          // Un refus rapide a pu déjà placer le focus sur le lien
          if (document.activeElement !== slugInput.current) {
            saveButton.current?.focus();
          }
        }}
      />
    </Drawer>
  );
}
