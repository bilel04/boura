"use client";

import { FieldError } from "@/components/shared/FieldError";

import { useRef, useEffect, type RefObject } from "react";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormSheet } from "@/components/shared/FormSheet";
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
  triggerRef?: RefObject<HTMLButtonElement | null>;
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
  triggerRef,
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
    <Form {...form}>
      <FormSheet
        side
        open={open}
        triggerRef={triggerRef}
        title="Nouveau produit"
        description="Renseignez l’unité, le prix et le stock initial."
        pending={mutation.isPending}
        onClose={handleClose}
        onSubmit={form.handleSubmit(handleSubmit)}
        footer={
          <>
            <Button type="button" variant="neutral" disabled={mutation.isPending} onClick={handleClose}>
              Annuler
            </Button>
            <Button type="submit" className="flex-1 sm:flex-none" disabled={mutation.isPending || units.length === 0}>
              {mutation.isPending ? "Création..." : "Créer le produit"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Nom du produit</FormLabel>
                <FormControl>
                  <Input className="min-h-11 border-herbier-field" placeholder="Ex : Rose rouge" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Description</FormLabel>
                <FormControl>
                  <Textarea placeholder="Ex : Tige longue 60cm, import Hollande" className="resize-none border-herbier-field" rows={3} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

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
                      onChange={(event) => field.onChange(event.target.value === "" ? 0 : Number(event.target.value))}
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
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger className="min-h-11 w-full border-herbier-field">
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
              <Button type="button" variant="outline" onClick={() => unitsQuery.refetch()}>
                Réessayer
              </Button>
            </div>
          )}

          <div className="grid grid-cols-2 items-start gap-3">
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
                      onChange={(event) => field.onChange(event.target.value === "" ? 0 : Number(event.target.value))}
                    />
                  </FormControl>
                  <FormMessage />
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
                      onChange={(event) => field.onChange(event.target.value === "" ? 0 : Number(event.target.value))}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <FormField
              control={form.control}
              name="stockAlertThreshold"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Seuil d’alerte</FormLabel>
                  <FormControl>
                    <Input
                      className="min-h-11 border-herbier-field"
                      type="number"
                      min={1}
                      placeholder="10"
                      {...field}
                      onChange={(event) => field.onChange(event.target.value === "" ? 0 : Number(event.target.value))}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="isAvailable"
            render={({ field }) => (
              <FormItem className="flex items-center justify-between gap-3 rounded-lg border p-3">
                <FormLabel className="text-sm font-medium">Disponible dans les compositions</FormLabel>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
              </FormItem>
            )}
          />

          {errorMessage && (
            <FieldError>
              {errorMessage}
            </FieldError>
          )}
        </div>
      </FormSheet>
    </Form>
  );
}
