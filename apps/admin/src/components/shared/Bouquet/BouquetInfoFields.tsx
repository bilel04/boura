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
  MenuOption,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Ban, CalendarClock, CircleCheck, Tag, TriangleAlert } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import type {
  CreateBouquetDto,
  CreateBouquetInput,
} from "@/schemas/bouquet.schema";
import { useCategories } from "@/queries/categories";
import { useActiveColors } from "@/queries/colors";
import { ImageUploadField, type PhotoState } from "./ImageUploadField";

interface BouquetInfoFieldsProps {
  readonly form: UseFormReturn<CreateBouquetInput, unknown, CreateBouquetDto>;
  readonly onPhotoState: (state: PhotoState) => void;
  readonly onLocalPhoto: (url: string | null) => void;
  readonly photoBlocked: number;
}

const STATUS_OPTIONS = [
  { value: "available", label: "Disponible", tone: "green", icon: CircleCheck },
  { value: "on_order", label: "Sur commande", tone: "blue", icon: CalendarClock },
  { value: "retired", label: "Retiré", tone: "mauve", icon: Ban },
] as const;

/** Champs d'information d'un bouquet, communs à la création et à la modification. */
export function BouquetInfoFields({
  form,
  onPhotoState,
  onLocalPhoto,
  photoBlocked,
}: BouquetInfoFieldsProps) {
  const { data: categories = [], isLoading: categoriesLoading } =
    useCategories();
  const { data: colors = [], isLoading: colorsLoading } = useActiveColors();

  let colorsMessage: string | null = null;
  if (colorsLoading) colorsMessage = "Chargement…";
  else if (colors.length === 0)
    colorsMessage =
      "Aucune couleur disponible. Créez-en dans la page Couleurs.";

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
              onStateChange={onPhotoState}
              onLocalPreview={onLocalPhoto}
              blocked={photoBlocked}
              onChange={(url) => {
                field.onChange(url);
                // Synchroniser gallery avec la même URL
                form.setValue("images.gallery", [url]);
                // La miniature d'une photo remplacée ne doit pas rester affichée
                form.setValue("images.thumbnail", undefined);
              }}
              onClear={() => {
                field.onChange("");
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
              <Input
                className="min-h-11 border-herbier-field"
                placeholder="Ex : Éclat Printanier"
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
                placeholder="Ex : Un bouquet printanier aux couleurs douces..."
                className="resize-none border-herbier-field"
                rows={3}
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <div className="grid gap-3 sm:grid-cols-2">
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
                  <SelectTrigger className="min-h-11 w-full border-herbier-field">
                    <SelectValue placeholder="Choisir..." />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {categories.map((cat) => (
                    <SelectItem
                      key={cat.id}
                      value={cat.id}
                      disabled={!cat.isActive && field.value !== cat.id}
                    >
                      <MenuOption
                        icon={Tag}
                        label={`${cat.name}${cat.isActive ? "" : " (inactive)"}`}
                      />
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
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
                  className="min-h-11 w-full border-herbier-field"
                  {...field}
                  value={field.value ?? ""}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      {/* Couleurs */}
      <FormField
        control={form.control}
        name="colorIds"
        render={({ field }) => {
          const selected = field.value ?? [];
          const toggle = (id: string) =>
            field.onChange(
              selected.includes(id)
                ? selected.filter((value) => value !== id)
                : [...selected, id],
            );

          return (
            <FormItem>
              <FormLabel>Couleurs</FormLabel>
              {colorsMessage ? (
                <p className="text-xs text-gray-400">{colorsMessage}</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {colors.map((color) => {
                    const isSelected = selected.includes(color.id);
                    return (
                      <button
                        key={color.id}
                        type="button"
                        onClick={() => toggle(color.id)}
                        aria-pressed={isSelected}
                        className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                          isSelected
                            ? "border-primary bg-rose text-primary"
                            : "border-herbier-field text-foreground hover:bg-muted"
                        }`}
                      >
                        <span
                          className="h-4 w-4 rounded-full border border-gray-300"
                          style={{ backgroundColor: color.hex }}
                          aria-hidden
                        />
                        {color.name}
                      </button>
                    );
                  })}
                </div>
              )}
              <FormMessage />
            </FormItem>
          );
        }}
      />

      <div className="grid gap-3 sm:grid-cols-2">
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
                  className="min-h-11 w-full border-herbier-field"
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
              <p className="text-xs text-muted-foreground">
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
                  className="min-h-11 w-full border-herbier-field"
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
              <p className="text-xs text-muted-foreground">
                Doit dépasser le prix ci-dessus. Le montant de la réduction
                s&apos;affiche tout seul chez le client.
              </p>
            </FormItem>
          )}
        />
      </div>

      {/* Statut */}
      <FormField
        control={form.control}
        name="status"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Statut</FormLabel>
            <Select onValueChange={field.onChange} value={field.value}>
              <FormControl>
                <SelectTrigger className="min-h-11 w-full border-herbier-field">
                  <SelectValue />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {/* La rupture est calculée : affichée, jamais proposée */}
                {field.value === "out_of_stock" && (
                  <SelectItem value="out_of_stock" disabled>
                    <MenuOption
                      tone="red"
                      icon={TriangleAlert}
                      label="Rupture (stock insuffisant)"
                    />
                  </SelectItem>
                )}
                {STATUS_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    <MenuOption {...opt} />
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />

      {/* Mise en avant */}
      <FormField
        control={form.control}
        name="isFeatured"
        render={({ field }) => (
          <FormItem>
            <div className="flex min-h-11 items-center justify-between gap-2">
              <FormLabel>Mise en avant sur la vitrine</FormLabel>
              <div className="flex items-center gap-2">
                <FormControl>
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </FormControl>
                <span className="text-sm text-muted-foreground">
                  {field.value ? "Oui" : "Non"}
                </span>
              </div>
            </div>
          </FormItem>
        )}
      />

      {/* Livrable le jour même */}
      <FormField
        control={form.control}
        name="sameDayDelivery"
        render={({ field }) => (
          <FormItem>
            <div className="flex min-h-11 items-center justify-between gap-2">
              <FormLabel>Livrable le jour même</FormLabel>
              <div className="flex items-center gap-2">
                <FormControl>
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </FormControl>
                <span className="text-sm text-muted-foreground">
                  {field.value ? "Oui" : "Non"}
                </span>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Annoncé au client tant que le bouquet est disponible et avant
              l&apos;heure limite de commande du jour.
            </p>
          </FormItem>
        )}
      />
    </>
  );
}
