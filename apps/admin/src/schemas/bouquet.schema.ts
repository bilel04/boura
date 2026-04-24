import { z } from "zod";

// ─── Shared ───────────────────────────────────────────────────────────────────

export const bouquetStatusSchema = z.enum([
  "available",
  "on_order",
  "out_of_stock",
]);

export const compositionItemSchema = z.object({
  productId: z.uuid("Product ID doit être un UUID valide"),
  quantity: z
    .number({ error: "La quantité doit être un nombre" })
    .int()
    .min(1, "La quantité doit être au moins 1"),
});

export const bouquetImagesSchema = z
  .object({
    main: z.url("URL invalide").optional(),
    thumbnail: z.url("URL invalide").optional(),
    gallery: z.array(z.url("URL invalide")).optional(),
  })
  .optional();

// ─── CreateBouquetDto ─────────────────────────────────────────────────────────

export const createBouquetSchema = z.object({
  categoryId: z.uuid("Category ID doit être un UUID valide"),

  name: z.string().min(2, "Le nom doit contenir au moins 2 caractères"),

  description: z
    .string()
    .min(10, "La description doit contenir au moins 10 caractères"),

  price: z
    .number({ error: "Le prix doit être un nombre" })
    .min(0, "Le prix doit être positif")
    .optional(),

  isFeatured: z.boolean().default(false),

  status: bouquetStatusSchema.default("available"),

  images: bouquetImagesSchema,

  compositions: z.array(compositionItemSchema).optional(),
});

export type CreateBouquetDto = z.output<typeof createBouquetSchema>;
export type CreateBouquetInput = z.input<typeof createBouquetSchema>;

// ─── UpdateBouquetDto ─────────────────────────────────────────────────────────

export const updateBouquetSchema = createBouquetSchema
  .omit({ compositions: true }) // compositions gérées via endpoints dédiés
  .partial();

export type UpdateBouquetDto = z.infer<typeof updateBouquetSchema>;
