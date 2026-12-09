import { z } from "zod";

// ─── Aligned with NestJS UpdateStockDto ──────────────────────────────────────

export const stockOperationSchema = z.enum(["SET", "ADD", "SUBTRACT"]);

export const updateStockSchema = z.object({
  quantity: z
    .number({ error: "La quantité doit être un nombre" })
    .int("La quantité doit être un entier")
    .min(0, "La quantité ne peut pas être négative"),
  operation: stockOperationSchema,
});

export type UpdateStockDto = z.infer<typeof updateStockSchema>;

// ─── Aligned with NestJS CreateProductDto ────────────────────────────────────

const inventoryItemSchema = z.object({
  name: z.string().min(2, "Le nom doit contenir au moins 2 caractères"),
  description: z
    .string()
    .optional(),
  price: z
    .number({ error: "Le prix doit être un nombre" })
    .min(0, "Le prix doit être positif"),
  stockQuantity: z
    .number()
    .int()
    .min(0, "Le stock ne peut pas être négatif")
    .default(0),
  stockAlertThreshold: z
    .number()
    .int()
    .min(1, "Le seuil d'alerte doit être au moins 1")
    .default(10),
  unit: z.enum(["TIGE", "BOUQUET", "PIECE", "PAPIER"]).default("PIECE"),
  maxStock: z
    .number()
    .int()
    .positive("Le stock max doit être positif")
    .default(100),
  images: z.array(z.string().url("URL invalide")).optional(),
  isAvailable: z.boolean().default(true),
});

export const createInventoryItemSchema = inventoryItemSchema.refine(values => values.stockQuantity <= values.maxStock, {
  path: ["maxStock"], message: "Le stock maximum est inférieur au stock initial",
});

export type CreateInventoryItemDto = z.infer<typeof createInventoryItemSchema>;
export type CreateInventoryItemInput = z.input<typeof createInventoryItemSchema>;

export const updateInventoryItemSchema = inventoryItemSchema.partial();
export type UpdateInventoryItemDto = z.infer<typeof updateInventoryItemSchema>;

// ─── Form schema for UpdateStockDialog ───────────────────────────────────────

/** Schema used by the dialog form (simpler UX: only quantity, operation fixed by context) */
export const updateStockFormSchema = z.object({
  stockQuantity: z
    .number({ error: "La quantité doit être un nombre" })
    .int("La quantité doit être un entier")
    .min(0, "La quantité ne peut pas être négative"),
});

export type UpdateStockFormDto = z.infer<typeof updateStockFormSchema>;
