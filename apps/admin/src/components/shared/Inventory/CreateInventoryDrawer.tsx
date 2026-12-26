"use client";

import { useRef, useEffect } from "react";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

import { createInventoryItemSchema } from "@/schemas/inventory.schema";
import type {
  CreateInventoryItemDto,
  CreateInventoryItemInput,
} from "@/schemas/inventory.schema";
import { useCreateProduct, useUnits } from "@/queries/inventory";
import { inventoryUnitLabel } from "@/types/inventory";

interface CreateInventoryDrawerProps {
  open: boolean;
  onClose: () => void;
}

const DEFAULT_VALUES: CreateInventoryItemInput = {
  name: "",
  description: "",
  price: 0,
  stockQuantity: 0,
  stockAlertThreshold: 10,
  unit: "PIECE",
  maxStock: 100,
  images: [],
  isAvailable: true,
};

const NO_UNITS: string[] = [];

export function CreateInventoryDrawer({
  open,
  onClose,
}: CreateInventoryDrawerProps) {
  const mutation = useCreateProduct();
  const unitsQuery = useUnits();
  const units = unitsQuery.data ?? NO_UNITS;
  const locked = useRef(false);

  const form = useForm<
    CreateInventoryItemInput,
    unknown,
    CreateInventoryItemDto
  >({
    resolver: zodResolver(createInventoryItemSchema),
    defaultValues: DEFAULT_VALUES,
  });

  // « Pièce » peut avoir été retirée de la liste
  const unit = form.watch("unit");
  useEffect(() => {
    if (unit && units.length > 0 && !units.includes(unit)) form.setValue("unit", units[0]);
  }, [form, unit, units]);

  function handleSubmit(dto: CreateInventoryItemDto) {
    if (locked.current) return;
    locked.current = true;
    mutation.mutate(dto, {
      onSettled: () => {
        locked.current = false;
      },
      onSuccess: () => {
        toast.success(`Produit créé · ${dto.name}`);
        form.reset(DEFAULT_VALUES);
        onClose();
      },
    });
  }

  function handleClose() {
    if (locked.current) return;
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
      <DrawerContent className="bg-herbier-canvas">
        <div className="mx-auto w-full max-w-md">
          <DrawerHeader className="text-left pb-2">
            <DrawerTitle className="text-2xl text-primary">
              Nouveau produit
            </DrawerTitle>
            <DrawerDescription>
              Renseignez l’unité, le prix et le stock initial.
            </DrawerDescription>
          </DrawerHeader>

          <div
            className="px-4 pb-2 overflow-y-auto max-h-[70vh]"
            style={{
              animation: "fade-in-up 0.3s ease both",
              animationDelay: "0.05s",
            }}
          >
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(handleSubmit)}
                className="space-y-4"
              >
                {/* Nom */}
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nom du produit</FormLabel>
                      <FormControl>
                        <Input
                          className="min-h-11 border-herbier-field"
                          placeholder="Ex : Rose rouge"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Description */}
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Ex : Tige longue 60cm, import Hollande"
                          className="resize-none border-herbier-field"
                          rows={3}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Prix + Unité */}
                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    control={form.control}
                    name="price"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Prix unitaire (TND)</FormLabel>
                        <FormControl>
                          <Input
                            className="min-h-11 border-herbier-field"
                            type="number"
                            min={0}
                            step={0.01}
                            placeholder="0.00"
                            {...field}
                            onChange={(e) => {
                              const val = e.target.value;
                              field.onChange(val === "" ? 0 : parseFloat(val));
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="unit"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Unité</FormLabel>
                        <Select
                          onValueChange={field.onChange}
                          value={field.value}
                        >
                          <FormControl>
                            <SelectTrigger className="min-h-11 border-herbier-field">
                              <SelectValue placeholder="Unité" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {units.map((unit) => (
                              <SelectItem key={unit} value={unit}>
                                {inventoryUnitLabel(unit)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {unitsQuery.isError && (
                  <div role="alert" className="flex items-center justify-between gap-3 text-sm text-destructive">
                    <p>Impossible de charger les unités.</p>
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11 rounded-full"
                      onClick={() => unitsQuery.refetch()}
                    >
                      Réessayer
                    </Button>
                  </div>
                )}

                {/* Stock initial + Seuil alerte */}
                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    control={form.control}
                    name="stockQuantity"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Stock initial</FormLabel>
                        <FormControl>
                          <Input
                            className="min-h-11 border-herbier-field"
                            type="number"
                            min={0}
                            placeholder="0"
                            {...field}
                            onChange={(e) => {
                              const val = e.target.value;
                              field.onChange(val === "" ? 0 : Number(val));
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="stockAlertThreshold"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Seuil d&apos;alerte</FormLabel>
                        <FormControl>
                          <Input
                            className="min-h-11 border-herbier-field"
                            type="number"
                            min={1}
                            placeholder="10"
                            {...field}
                            onChange={(e) => {
                              const val = e.target.value;
                              field.onChange(val === "" ? 0 : Number(val));
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Disponible */}
                <FormField
                  control={form.control}
                  name="isAvailable"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between rounded-lg border p-3">
                      <div>
                        <FormLabel className="text-sm font-medium">
                          Disponible dans les compositions
                        </FormLabel>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="maxStock"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Stock maximum</FormLabel>
                      <FormControl>
                        <Input
                          className="min-h-11 border-herbier-field"
                          type="number"
                          min={0}
                          placeholder="100"
                          {...field}
                          onChange={(e) => {
                            const val = e.target.value;
                            field.onChange(val === "" ? 0 : Number(val));
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Mutation error */}
                {errorMessage && (
                  <p role="alert" className="text-sm text-destructive">
                    {errorMessage}
                  </p>
                )}

                <DrawerFooter className="px-0 pt-2">
                  <Button
                    type="submit"
                    disabled={mutation.isPending || units.length === 0}
                    className="min-h-11 w-full rounded-full"
                  >
                    {mutation.isPending ? "Création..." : "Créer le produit"}
                  </Button>
                  <DrawerClose asChild>
                    <Button
                      type="button"
                      variant="neutral"
                      disabled={mutation.isPending}
                      className="min-h-11 w-full rounded-full"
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
