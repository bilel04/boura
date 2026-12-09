"use client";

import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerDescription,
  DrawerTitle,
  DrawerFooter,
  DrawerClose,
} from "@/components/ui/drawer";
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
  readonly bouquet: Bouquet | null;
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
  onClose,
}: EditBouquetDrawerProps) {
  const open = Boolean(bouquet);
  const locked = useRef(false);
  const mutation = useUpdateBouquet(bouquet?.id ?? "");

  const form = useForm<CreateBouquetInput, unknown, CreateBouquetDto>({
    resolver: zodResolver(createBouquetSchema),
  });

  useEffect(() => {
    if (bouquet) form.reset(toFormValues(bouquet));
  }, [bouquet, form]);

  function handleSubmit(dto: CreateBouquetDto) {
    if (!bouquet || locked.current) return;
    locked.current = true;
    // Les compositions passent par leurs endpoints dédiés
    const { compositions: _compositions, ...fields } = dto;
    mutation.mutate(
      {
        ...fields,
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
    <Drawer
      open={open}
      onOpenChange={(v) => {
        if (!v) handleClose();
      }}
    >
      <DrawerContent className="bg-herbier-canvas">
        <div className="mx-auto w-full max-w-md">
          <DrawerHeader className="text-left pb-2">
            <DrawerTitle className="text-2xl text-primary">
              Modifier le bouquet
            </DrawerTitle>
            <DrawerDescription>{bouquet?.name}</DrawerDescription>
          </DrawerHeader>

          <div
            className="px-4 pb-2 overflow-y-auto max-h-[72vh]"
            style={{
              animation: "fade-in-up 0.3s ease both",
              animationDelay: "0.1s",
            }}
          >
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(handleSubmit)}
                className="space-y-4"
              >
                <BouquetInfoFields form={form} />

                {errorMessage && (
                  <p role="alert" className="text-sm text-destructive">
                    {errorMessage}
                  </p>
                )}

                <DrawerFooter className="px-0 pt-2">
                  <Button
                    type="submit"
                    disabled={mutation.isPending}
                    className="min-h-11 w-full rounded-full"
                  >
                    {mutation.isPending ? "Enregistrement..." : "Enregistrer"}
                  </Button>
                  <DrawerClose asChild>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleClose}
                      disabled={mutation.isPending}
                      className="mb-6 min-h-11 w-full rounded-full"
                    >
                      Annuler
                    </Button>
                  </DrawerClose>
                </DrawerFooter>
              </form>
            </Form>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
