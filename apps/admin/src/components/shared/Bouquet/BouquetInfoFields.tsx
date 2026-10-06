"use client";

import type { UseFormReturn } from "react-hook-form";
import {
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
import { Switch } from "@/components/ui/switch";
import type {
  CreateBouquetDto,
  CreateBouquetInput,
} from "@/schemas/bouquet.schema";
import { useCategories } from "@/queries/categories";
import { ImageUploadField } from "./ImageUploadField";

interface BouquetInfoFieldsProps {
  readonly form: UseFormReturn<CreateBouquetInput, unknown, CreateBouquetDto>;
}

const STATUS_OPTIONS = [
  { value: "available", label: "Disponible" },
  { value: "on_order", label: "Sur commande" },
  { value: "out_of_stock", label: "Rupture" },
] as const;

/** Champs d'information d'un bouquet, communs à la création et à la modification. */
export function BouquetInfoFields({ form }: BouquetInfoFieldsProps) {
  const { data: categories = [], isLoading: categoriesLoading } =
    useCategories();

  return (
    <>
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
                // La miniature d'une photo remplacée ne doit pas rester affichée
                form.setValue("images.thumbnail", undefined);
              }}
              onClear={() => {
                field.onChange(undefined);
                form.setValue("images.gallery", undefined);
                form.setValue("images.thumbnail", undefined);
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
    </>
  );
}
