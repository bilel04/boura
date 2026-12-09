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

export const updateCategorySchema = z.object({
  name: z.string().min(2, "Minimum 2 caractères"),
  slug: z
    .string()
    .regex(slugPattern, "Lettres minuscules, chiffres et tirets uniquement")
    .optional()
    .or(z.literal("")),
  description: z.string().optional(),
  imageUrl: z.string().url("URL d'image invalide").optional().or(z.literal("")),
});

export type UpdateCategoryInput = z.input<typeof updateCategorySchema>;
export type UpdateCategoryDto = z.output<typeof updateCategorySchema>;
