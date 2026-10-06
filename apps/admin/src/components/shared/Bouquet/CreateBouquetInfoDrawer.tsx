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
import { Flower2 } from "lucide-react";
import {
  createBouquetSchema,
  type CreateBouquetDto,
  type CreateBouquetInput,
} from "@/schemas/bouquet.schema";
import { useCreateBouquet } from "@/queries/bouquets";
import { useCategories } from "@/queries/categories";
import { ImageUploadField } from "./ImageUploadField";

interface CreateBouquetInfoDrawerProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onSuccess: (bouquetId: string, bouquetName: string) => void;
}

const STATUS_OPTIONS = [
  { value: "available", label: "Disponible" },
  { value: "on_order", label: "Sur commande" },
  { value: "out_of_stock", label: "Rupture" },
] as const;

const DEFAULT_VALUES: CreateBouquetInput = {
  name: "",
  description: "",
  categoryId: "",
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
  const { data: categories = [], isLoading: categoriesLoading } =
    useCategories();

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
                {/* Image principale */}
                <FormField
                  control={form.control}
                  name="images.main"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Photo principale</FormLabel>
                      <ImageUploadField
                        value={field.value}
                        onChange={(url) => {
                          field.onChange(url);
                          // Synchroniser gallery avec la même URL
                          form.setValue("images.gallery", [url]);
                        }}
                        onClear={() => {
                          field.onChange(undefined);
                          form.setValue("images.gallery", undefined);
                        }}
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Nom */}
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nom du bouquet</FormLabel>
                      <FormControl>
                        <Input placeholder="Ex : Éclat Printanier" {...field} />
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
                          placeholder="Ex : Un bouquet printanier aux couleurs douces..."
                          className="resize-none"
                          rows={3}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Catégorie */}
                <FormField
                  control={form.control}
                  name="categoryId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Catégorie</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                        disabled={categoriesLoading}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Choisir..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {categories.map((cat) => (
                            <SelectItem key={cat.id} value={cat.id}>
                              {cat.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Prix */}
                <FormField
                  control={form.control}
                  name="price"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Prix (TND)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={0}
                          step={0.01}
                          placeholder="Calculé auto"
                          className="w-full"
                          {...field}
                          value={field.value ?? ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            field.onChange(
                              val === "" ? undefined : Number.parseFloat(val),
                            );
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                      <p className="text-[10px] text-gray-400">
                        Laisser vide = calculé depuis la composition
                      </p>
                    </FormItem>
                  )}
                />

                {/* Prix d'origine (barré) */}
                <FormField
                  control={form.control}
                  name="compareAtPrice"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Prix d&apos;origine barré (TND)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={0}
                          step={0.01}
                          placeholder="Aucune promotion"
                          className="w-full"
                          {...field}
                          value={field.value ?? ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            field.onChange(
                              val === "" ? undefined : Number.parseFloat(val),
                            );
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                      <p className="text-[10px] text-gray-400">
                        Doit dépasser le prix ci-dessus. Le montant de la
                        réduction s&apos;affiche tout seul chez le client.
                      </p>
                    </FormItem>
                  )}
                />

                {/* Étiquette */}
                <FormField
                  control={form.control}
                  name="badge"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Étiquette</FormLabel>
                      <FormControl>
                        <Input
                          maxLength={30}
                          placeholder="Ex : Vase offert"
                          className="w-full"
                          {...field}
                          value={field.value ?? ""}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Statut */}
                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Statut</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {STATUS_OPTIONS.map((opt) => (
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

                {/* Livrable le jour même */}
                <FormField
                  control={form.control}
                  name="sameDayDelivery"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Livrable le jour même</FormLabel>
                      <div className="flex items-center gap-2 h-10">
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <span className="text-xs text-gray-500">
                          {field.value ? "Activée" : "Désactivée"}
                        </span>
                      </div>
                      <p className="text-[10px] text-gray-400">
                        Annoncé au client tant que le bouquet est disponible et
                        avant l&apos;heure limite de commande du jour.
                      </p>
                    </FormItem>
                  )}
                />

                {/* Mise en avant */}
                <FormField
                  control={form.control}
                  name="isFeatured"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Mise en avant (Afficher au client ?)</FormLabel>
                      <div className="flex items-center gap-2 h-10">
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <span className="text-xs text-gray-500">
                          {field.value ? "Activée" : "Désactivée"}
                        </span>
                      </div>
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
