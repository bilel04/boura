import { z } from "zod";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const createCategorySchema = z.object({
  isActive: z.boolean().optional(),
  name: z.string().min(2, "Minimum 2 caractères"),
  slug: z
    .string()
    .regex(slugPattern, "Lettres minuscules, chiffres et tirets uniquement")
    .optional()
    .or(z.literal("")),
  description: z.string().optional(),
  imageUrl: z.string().url("URL d'image invalide").optional().or(z.literal("")),
});

export type CreateCategoryInput = z.input<typeof createCategorySchema>;
export type CreateCategoryDto = z.output<typeof createCategorySchema>;

export const SLUG_REQUIRED = "Indiquez le lien de la page.";
export const SLUG_FORMAT = "Lettres minuscules, chiffres et tirets uniquement";
export const isSlug = (value: string) => slugPattern.test(value);

export const updateCategorySchema = z.object({
  name: z.string().min(2, "Minimum 2 caractères"),
  // Sans lien, la page de l'occasion disparaît
  slug: z.string().min(1, SLUG_REQUIRED).regex(slugPattern, SLUG_FORMAT),
  description: z.string().optional(),
  imageUrl: z.string().url("URL d'image invalide").optional().or(z.literal("")),
});

export type UpdateCategoryInput = z.input<typeof updateCategorySchema>;
export type UpdateCategoryDto = z.output<typeof updateCategorySchema>;
