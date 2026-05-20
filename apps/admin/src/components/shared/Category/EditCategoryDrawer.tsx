"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Tag } from "lucide-react";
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

export function EditCategoryDrawer({ category, onClose }: EditCategoryDrawerProps) {
  const open = Boolean(category);
  const mutation = useUpdateCategory();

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
    if (!category) return;
    mutation.mutate(
      { id: category.id, dto },
      {
        onSuccess: (updated) => {
          toast.success(`"${updated.name}" mise à jour avec succès`);
          mutation.reset();
          onClose();
        },
      },
    );
  }

  function handleClose() {
    if (mutation.isPending) return;
    mutation.reset();
    onClose();
  }

  const errorMessage =
    mutation.isError
      ? mutation.error instanceof Error
        ? mutation.error.message
        : "Une erreur est survenue."
      : null;

  return (
    <Drawer open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DrawerContent>
        <div className="mx-auto w-full max-w-md">
          <DrawerHeader className="text-left pb-2">
            <div
              className="flex items-center gap-3 mb-1"
              style={{ animation: "fade-in-up 0.3s ease both" }}
            >
              <div className="rounded-full bg-teal-50 p-2">
                <Tag
                  className="h-5 w-5 text-[#277475]"
                  style={{ animation: "scale-in 0.3s ease both" }}
                />
              </div>
              <div>
                <DrawerTitle className="text-[#277475]">
                  Modifier la catégorie
                </DrawerTitle>
                <p className="text-xs text-gray-400 mt-0.5">
                  {category?.name}
                </p>
              </div>
            </div>
          </DrawerHeader>

          <div
            className="px-4 pb-2 overflow-y-auto max-h-[72vh]"
            style={{ animation: "fade-in-up 0.3s ease both", animationDelay: "0.1s" }}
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
                        <Input placeholder="Ex : Roses" {...field} />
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
                        <Input placeholder="ex: roses" {...field} />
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
                          className="resize-none"
                          rows={3}
                          {...field}
                        />
                      </FormControl>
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
