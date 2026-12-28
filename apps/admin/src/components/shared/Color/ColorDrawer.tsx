"use client";

import { FieldError } from "@/components/shared/FieldError";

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
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  colorSchema,
  type ColorDto,
  type ColorInput,
} from "@/schemas/color.schema";
import { useCreateColor, useUpdateColor } from "@/queries/colors";
import type { Color } from "@/types/color";

const DEFAULT_VALUES: ColorInput = {
  name: "",
  hex: "#277475",
  displayOrder: undefined,
  isActive: true,
};

const HEX_PATTERN = /^#[0-9a-fA-F]{6}$/;

interface ColorDrawerProps {
  readonly open: boolean;
  /** null = création, sinon modification de cette couleur */
  readonly color: Color | null;
  readonly onClose: () => void;
}

export function ColorDrawer({ open, color, onClose }: ColorDrawerProps) {
  const createMutation = useCreateColor();
  const updateMutation = useUpdateColor();
  const mutation = color ? updateMutation : createMutation;
  const locked = useRef(false);

  const form = useForm<ColorInput, unknown, ColorDto>({
    resolver: zodResolver(colorSchema),
    defaultValues: DEFAULT_VALUES,
  });

  useEffect(() => {
    if (!open) return;
    form.reset(
      color
        ? { name: color.name, hex: color.hex, displayOrder: color.displayOrder }
        : DEFAULT_VALUES,
    );
  }, [open, color, form]);

  function handleSubmit(dto: ColorDto) {
    if (locked.current) return;
    locked.current = true;
    const onSettled = () => {
      locked.current = false;
    };
    const onSuccess = (saved: Color) => {
      locked.current = false;
      toast.success(
        color
          ? `"${saved.name}" mise à jour avec succès`
          : `"${saved.name}" créée avec succès`,
      );
      handleClose(true);
    };
    if (color) {
      updateMutation.mutate({ id: color.id, dto }, { onSuccess, onSettled });
    } else {
      createMutation.mutate(dto, { onSuccess, onSettled });
    }
  }

  function handleClose(force = false) {
    if (locked.current && !force) return;

    onClose();
  }

  const errorMessage = mutation.isError
    ? mutation.error.message || "Une erreur est survenue."
    : null;

  const hex = form.watch("hex");
  const previewHex = HEX_PATTERN.test(hex ?? "") ? hex : "#E5E7EB";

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
              {color ? "Modifier la couleur" : "Nouvelle couleur"}
            </DrawerTitle>
            <DrawerDescription>
              {color?.name ?? "Renseignez le nom et le code de la couleur."}
            </DrawerDescription>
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
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nom</FormLabel>
                      <FormControl>
                        <Input
                          className="min-h-11 border-herbier-field"
                          placeholder="Ex : Rose poudré"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="hex"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Code couleur</FormLabel>
                      <div className="flex items-center gap-3">
                        <input
                          type="color"
                          aria-label="Choisir la couleur"
                          value={previewHex}
                          onChange={(e) =>
                            field.onChange(e.target.value.toUpperCase())
                          }
                          className="min-h-11 w-12 cursor-pointer rounded-md border border-gray-200 bg-white p-1"
                        />
                        <FormControl>
                          <Input
                            placeholder="#C62828"
                            maxLength={7}
                            className="min-h-11 border-herbier-field font-mono uppercase"
                            {...field}
                          />
                        </FormControl>
                        <span
                          className="h-10 w-10 flex-shrink-0 rounded-full border border-gray-200"
                          style={{ backgroundColor: previewHex }}
                          aria-hidden
                        />
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="displayOrder"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Ordre d&apos;affichage</FormLabel>
                      <FormControl>
                        <Input
                          className="min-h-11 border-herbier-field"
                          type="number"
                          min={0}
                          step={1}
                          placeholder="Laissez vide pour la placer en dernier"
                          value={field.value ?? ""}
                          onChange={(e) =>
                            field.onChange(
                              e.target.value === ""
                                ? undefined
                                : Number(e.target.value),
                            )
                          }
                        />
                      </FormControl>
                      <FormDescription>
                        Les petits nombres apparaissent en premier.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {!color && (
                  <FormField
                    control={form.control}
                    name="isActive"
                    render={({ field }) => (
                      <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
                        <input
                          type="checkbox"
                          checked={field.value ?? true}
                          onChange={(event) =>
                            field.onChange(event.target.checked)
                          }
                        />
                        Couleur active
                      </label>
                    )}
                  />
                )}
                {errorMessage && (
                  <FieldError>
                    {errorMessage}
                  </FieldError>
                )}

                <DrawerFooter className="px-0 pt-2">
                  <Button
                    type="submit"
                    disabled={mutation.isPending}
                    className="min-h-11 w-full rounded-full"
                  >
                    {mutation.isPending
                      ? "Enregistrement…"
                      : color
                        ? "Enregistrer"
                        : "Créer la couleur"}
                  </Button>
                  <DrawerClose asChild>
                    <Button
                      type="button"
                      variant="neutral"
                      onClick={() => handleClose()}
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
