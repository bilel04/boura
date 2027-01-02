import { z } from "zod";

// ─── Shared ───────────────────────────────────────────────────────────────────

export const bouquetStatusSchema = z.enum([
  "available",
  "on_order",
  "out_of_stock",
  "retired",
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
    // "" = photo retirée : `undefined` ferait revenir l'ancienne dans le formulaire
    main: z
      .union([z.url("URL invalide"), z.literal("").transform(() => undefined)])
      .optional(),
    thumbnail: z.url("URL invalide").optional(),
    gallery: z.array(z.url("URL invalide")).optional(),
  })
  .optional();

// ─── CreateBouquetDto ─────────────────────────────────────────────────────────

const bouquetFields = z.object({
  categoryId: z.uuid("Category ID doit être un UUID valide"),

  name: z.string().min(2, "Le nom doit contenir au moins 2 caractères"),

  description: z
    .string()
    .min(10, "La description doit contenir au moins 10 caractères"),

  price: z
    .number({ error: "Le prix doit être un nombre" })
    .min(0, "Le prix doit être positif")
    .optional(),

  compareAtPrice: z
    .number({ error: "Le prix d'origine doit être un nombre" })
    .min(0, "Le prix d'origine doit être positif")
    .nullable()
    .optional(),

  badge: z
    .string()
    .max(30, "L'étiquette ne doit pas dépasser 30 caractères")
    .optional(),

  sameDayDelivery: z.boolean().default(false),

  isFeatured: z.boolean().default(false),

  status: bouquetStatusSchema.default("available"),

  images: bouquetImagesSchema,

  // Absent = inchangé ; [] = retire toutes les couleurs
  colorIds: z.array(z.uuid()).optional(),

  compositions: z.array(compositionItemSchema).optional(),
});

// Le prix d'origine n'a de sens qu'au-dessus d'un prix saisi (même règle que l'API)
function checkPromotion(
  value: { price?: number | null; compareAtPrice?: number | null },
  ctx: z.RefinementCtx,
) {
  if (value.compareAtPrice === null || value.compareAtPrice === undefined) return;

  if (value.price === null || value.price === undefined) {
    ctx.addIssue({
      code: "custom",
      path: ["compareAtPrice"],
      message: "Renseignez d'abord le prix du bouquet",
    });
  } else if (value.compareAtPrice <= value.price) {
    ctx.addIssue({
      code: "custom",
      path: ["compareAtPrice"],
      message: "Le prix d'origine doit être supérieur au prix",
    });
  }
}

export const createBouquetSchema = bouquetFields.superRefine(checkPromotion);

export type CreateBouquetDto = z.output<typeof createBouquetSchema>;
export type CreateBouquetInput = z.input<typeof createBouquetSchema>;

// ─── UpdateBouquetDto ─────────────────────────────────────────────────────────

export const updateBouquetSchema = bouquetFields
  .omit({ compositions: true }) // compositions gérées via endpoints dédiés
  // null efface le prix saisi : le bouquet repasse au prix calculé
  .extend({ price: bouquetFields.shape.price.nullable() })
  .partial()
  .superRefine(checkPromotion);

export type UpdateBouquetDto = z.infer<typeof updateBouquetSchema>;
