"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerFooter,
  DrawerClose,
} from "@/components/ui/drawer";
import { Form } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Flower2 } from "lucide-react";
import {
  createBouquetSchema,
  type CreateBouquetDto,
  type CreateBouquetInput,
} from "@/schemas/bouquet.schema";
import { useCreateBouquet } from "@/queries/bouquets";
import { BouquetInfoFields } from "./BouquetInfoFields";

interface CreateBouquetInfoDrawerProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onSuccess: (bouquetId: string, bouquetName: string) => void;
}

const DEFAULT_VALUES: CreateBouquetInput = {
  name: "",
  description: "",
  categoryId: "",
  colorIds: [],
  price: undefined,
  compareAtPrice: undefined,
  badge: "",
  status: "available",
  sameDayDelivery: false,
  isFeatured: false,
  images: undefined,
  compositions: [],
};

export function CreateBouquetInfoDrawer({
  open,
  onClose,
  onSuccess,
}: CreateBouquetInfoDrawerProps) {
  const mutation = useCreateBouquet();

  const form = useForm<CreateBouquetInput, unknown, CreateBouquetDto>({
    resolver: zodResolver(createBouquetSchema),
    defaultValues: DEFAULT_VALUES,
  });

  function handleSubmit(dto: CreateBouquetDto) {
    mutation.mutate(dto, {
      onSuccess: (bouquet) => {
        form.reset(DEFAULT_VALUES);
        onClose();
        onSuccess(bouquet.id, bouquet.name);
      },
    });
  }

  function handleClose() {
    form.reset(DEFAULT_VALUES);
    mutation.reset();
    onClose();
  }

  
  const errorMessage = mutation.isError
    ? mutation.error instanceof Error
      ? mutation.error.message
      : "Une erreur est survenue."
    : null;

  return (
    <Drawer open={open} onOpenChange={(v) => !v && handleClose()}>
      <DrawerContent>
        <div className="mx-auto w-full max-w-md">
          <DrawerHeader className="text-left pb-2">
            {/* Icon + title */}
            <div
              className="flex items-center gap-3 mb-1"
              style={{ animation: "fade-in-up 0.3s ease both" }}
            >
              <div className="rounded-full bg-[#eaf1ec] p-2">
                <Flower2
                  className="h-5 w-5 text-[#277475]"
                  style={{ animation: "scale-in 0.3s ease both" }}
                />
              </div>
              <div>
                <DrawerTitle className="text-[#277475]">
                  Nouveau bouquet
                </DrawerTitle>
                <p className="text-xs text-gray-400 mt-0.5">
                  Étape 1 sur 2 — Informations de base
                </p>
              </div>
            </div>

            {/* Step indicator */}
            <div
              className="flex gap-1.5 mt-2"
              style={{
                animation: "fade-in 0.4s ease both",
                animationDelay: "0.1s",
              }}
            >
              <div className="h-1 flex-1 rounded-full bg-[#277475]" />
              <div className="h-1 flex-1 rounded-full bg-gray-200" />
            </div>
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
                  <p className="text-xs text-red-500">{errorMessage}</p>
                )}

                <DrawerFooter className="px-0 pt-2">
                  <Button
                    type="submit"
                    disabled={mutation.isPending}
                    className="bg-[#277475] hover:bg-[#234d32] text-white w-full"
                  >
                    {mutation.isPending
                      ? "Création..."
                      : "Créer et ajouter les compositions →"}
                  </Button>
                  <DrawerClose asChild>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleClose}
                      disabled={mutation.isPending}
                      className="w-full mb-6"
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
