"use client";

import { FieldError } from "@/components/shared/FieldError";

import { useRef } from "react";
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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  createCategorySchema,
  type CreateCategoryInput,
  type CreateCategoryDto,
} from "@/schemas/category.schema";
import { useCreateCategory } from "@/queries/categories";
import { ImageUploadField } from "@/components/shared/Bouquet/ImageUploadField";

interface CreateCategoryDrawerProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

const DEFAULT_VALUES: CreateCategoryInput = {
  name: "",
  slug: "",
  description: "",
  imageUrl: "",
  isActive: true,
};

function slugPreview(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function CreateCategoryDrawer({
  open,
  onClose,
}: CreateCategoryDrawerProps) {
  const mutation = useCreateCategory();
  const locked = useRef(false);

  const form = useForm<CreateCategoryInput, unknown, CreateCategoryDto>({
    resolver: zodResolver(createCategorySchema),
    defaultValues: DEFAULT_VALUES,
  });

  const nameValue = form.watch("name");
  const slugValue = form.watch("slug");

  function handleSubmit(dto: CreateCategoryDto) {
    if (locked.current) return;
    locked.current = true;
    mutation.mutate(dto, {
      onSettled: () => {
        locked.current = false;
      },
      onSuccess: (category) => {
        toast.success(`"${category.name}" créée avec succès`);
        form.reset(DEFAULT_VALUES);
        locked.current = false;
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
              Nouvelle catégorie
            </DrawerTitle>
            <DrawerDescription>
              Renseignez le nom de la catégorie.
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
                {/* Image */}
                <FormField
                  control={form.control}
                  name="imageUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Photo</FormLabel>
                      <ImageUploadField
                        value={field.value}
                        onChange={field.onChange}
                        onClear={() => field.onChange("")}
                        bucket="categories"
                        folder="categories"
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
                      <FormLabel>Nom</FormLabel>
                      <FormControl>
                        <Input
                          className="min-h-11 border-herbier-field"
                          placeholder="Ex : Roses"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Slug */}
                <FormField
                  control={form.control}
                  name="slug"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Slug (URL)</FormLabel>
                      <FormControl>
                        <Input placeholder="ex: roses (optionnel)" {...field} />
                      </FormControl>
                      {!slugValue && nameValue && (
                        <p className="text-[10px] text-gray-400">
                          Généré automatiquement →{" "}
                          <span className="font-mono">
                            {slugPreview(nameValue)}
                          </span>
                        </p>
                      )}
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
                          placeholder="Ex : Bouquets à base de roses fraîches..."
                          className="resize-none border-herbier-field"
                          rows={3}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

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
                      Catégorie active
                    </label>
                  )}
                />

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
                    {mutation.isPending ? "Création..." : "Créer la catégorie"}
                  </Button>
                  <DrawerClose asChild>
                    <Button
                      type="button"
                      variant="neutral"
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
