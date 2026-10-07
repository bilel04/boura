"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Palette } from "lucide-react";
import { toast } from "sonner";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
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
    const onSuccess = (saved: Color) => {
      toast.success(
        color
          ? `"${saved.name}" mise à jour avec succès`
          : `"${saved.name}" créée avec succès`,
      );
      handleClose(true);
    };
    if (color) {
      updateMutation.mutate({ id: color.id, dto }, { onSuccess });
    } else {
      createMutation.mutate(dto, { onSuccess });
    }
  }

  function handleClose(force = false) {
    if (mutation.isPending && !force) return;
    createMutation.reset();
    updateMutation.reset();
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
      <DrawerContent>
        <div className="mx-auto w-full max-w-md">
          <DrawerHeader className="text-left pb-2">
            <div
              className="flex items-center gap-3 mb-1"
              style={{ animation: "fade-in-up 0.3s ease both" }}
            >
              <div className="rounded-full bg-teal-50 p-2">
                <Palette
                  className="h-5 w-5 text-[#277475]"
                  style={{ animation: "scale-in 0.3s ease both" }}
                />
              </div>
              <div>
                <DrawerTitle className="text-[#277475]">
                  {color ? "Modifier la couleur" : "Nouvelle couleur"}
                </DrawerTitle>
                {color && (
                  <p className="text-xs text-gray-400 mt-0.5">{color.name}</p>
                )}
              </div>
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
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nom</FormLabel>
                      <FormControl>
                        <Input placeholder="Ex : Rose poudré" {...field} />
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
                          className="h-10 w-12 cursor-pointer rounded-md border border-gray-200 bg-white p-1"
                        />
                        <FormControl>
                          <Input
                            placeholder="#C62828"
                            maxLength={7}
                            className="font-mono uppercase"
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

                {errorMessage && (
                  <p className="text-xs text-red-500">{errorMessage}</p>
                )}

                <DrawerFooter className="px-0 pt-2">
                  <Button
                    type="submit"
                    disabled={mutation.isPending}
                    className="bg-[#277475] hover:bg-[#1f5e5f] text-white w-full"
                  >
                    {mutation.isPending ? "Enregistrement..." : "Enregistrer"}
                  </Button>
                  <DrawerClose asChild>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => handleClose()}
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
