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
import { PackagePlus } from "lucide-react";

import {
  CreateInventoryItemDto,
  CreateInventoryItemInput,
  createInventoryItemSchema,
} from "@/schemas/inventory.schema";
import { useCreateProduct } from "@/queries/inventory";

interface CreateInventoryDrawerProps {
  open: boolean;
  onClose: () => void;
}

const UNIT_OPTIONS = [
  { value: "TIGE", label: "Tige" },
  { value: "BOUQUET", label: "Bouquet" },
  { value: "PIECE", label: "Pièce" },
  { value: "PAPIER", label: "Papier" },
] as const;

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

export function CreateInventoryDrawer({
  open,
  onClose,
}: CreateInventoryDrawerProps) {
  const mutation = useCreateProduct();

  const form = useForm<CreateInventoryItemInput, any, CreateInventoryItemDto>({
    resolver: zodResolver(createInventoryItemSchema),
    defaultValues: DEFAULT_VALUES,
  });

  function handleSubmit(dto: CreateInventoryItemDto) {
    mutation.mutate(dto, {
      onSuccess: () => {
        form.reset(DEFAULT_VALUES);
        onClose();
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
            <div className="flex items-center gap-3 mb-1">
              <div className="rounded-full bg-[#eaf1ec] p-2">
                <PackagePlus
                  className="h-5 w-5 text-[#277475]"
                  style={{ animation: "scale-in 0.3s ease both" }}
                />
              </div>
              <DrawerTitle className="text-[#277475]">
                Nouveau produit
              </DrawerTitle>
            </div>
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
                        <Input placeholder="Ex : Rose Rouge Naomi" {...field} />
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
                          className="resize-none"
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
                          defaultValue={field.value}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Unité" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {UNIT_OPTIONS.map((opt) => (
                              <SelectItem key={opt.value} value={opt.value}>
                                {opt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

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
                            type="number"
                            min={0}
                            placeholder="0"
                            {...field}
                            onChange={(e) => {
                              const val = e.target.value;
                              field.onChange(
                                val === "" ? 0 : parseInt(val, 10),
                              );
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
                            type="number"
                            min={1}
                            placeholder="10"
                            {...field}
                            onChange={(e) => {
                              const val = e.target.value;
                              field.onChange(
                                val === "" ? 0 : parseInt(val, 10),
                              );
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
                          Disponible à la vente
                        </FormLabel>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Le produit sera visible dans la création des bouquets ?
                        </p>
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
                      <FormLabel>Max stock</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={0}
                          placeholder="100"
                          {...field}
                          onChange={(e) => {
                            const val = e.target.value;
                            field.onChange(val === "" ? 0 : parseInt(val, 10));
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Mutation error */}
                {errorMessage && (
                  <p className="text-xs text-red-500">{errorMessage}</p>
                )}

                <DrawerFooter className="px-0 pt-2">
                  <Button
                    type="submit"
                    disabled={mutation.isPending}
                    className="bg-[var(--primary-container)] hover:bg-[var(--primary)] text-white w-full"
                  >
                    {mutation.isPending ? "Création..." : "Créer le produit"}
                  </Button>
                  <DrawerClose asChild>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={mutation.isPending}
                      className="w-full"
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
