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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  updateCategorySchema,
  type UpdateCategoryInput,
  type UpdateCategoryDto,
} from "@/schemas/category.schema";
import { useUpdateCategory } from "@/queries/categories";
import { ImageUploadField } from "@/components/shared/Bouquet/ImageUploadField";
import type { Category } from "@/types/category";

interface EditCategoryDrawerProps {
  readonly category: Category | null;
  readonly onClose: () => void;
}

export function EditCategoryDrawer({
  category,
  onClose,
}: EditCategoryDrawerProps) {
  const open = Boolean(category);
  const mutation = useUpdateCategory();
  const locked = useRef(false);

  const form = useForm<UpdateCategoryInput, unknown, UpdateCategoryDto>({
    resolver: zodResolver(updateCategorySchema),
    defaultValues: { name: "", slug: "", description: "", imageUrl: "" },
  });

  useEffect(() => {
    if (category) {
      form.reset({
        name: category.name,
        slug: category.slug ?? "",
        description: category.description ?? "",
        imageUrl: category.imageUrl ?? "",
      });
    }
  }, [category, form]);

  function handleSubmit(dto: UpdateCategoryDto) {
    if (!category || locked.current) return;
    locked.current = true;
    mutation.mutate(
      { id: category.id, dto },
      {
        onSettled: () => {
          locked.current = false;
        },
        onSuccess: (updated) => {
          toast.success(`"${updated.name}" mise à jour avec succès`);
          locked.current = false;
          onClose();
        },
      },
    );
  }

  function handleClose() {
    if (locked.current) return;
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
              Modifier la catégorie
            </DrawerTitle>
            <DrawerDescription>{category?.name}</DrawerDescription>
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
                        <Input
                          className="min-h-11 border-herbier-field"
                          placeholder="ex: roses"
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
                    {mutation.isPending ? "Enregistrement..." : "Enregistrer"}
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
