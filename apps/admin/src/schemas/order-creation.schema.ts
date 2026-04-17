import { z } from "zod";

const phoneRegex = /^\d{2}\s?\d{3}\s?\d{3}$/;

// ─── Shapes partagées (plain objects, pas de ZodObject) ───────────────────────
// On évite .merge() qui est déprécié en Zod v4 et cassait le .refine().
// On spread les shapes directement dans z.object({}).

const customerShape = {
  customerName: z.string().min(2, "Le nom doit contenir au moins 2 caractères"),
  customerEmail: z
    .string()
    .email({ error: "Email invalide" })
    .optional()
    .or(z.literal("")),
  customerPhone: z
    .string()
    .refine((val) => phoneRegex.test(val), "Format invalide. Ex: 23 345 678"),
};

const deliveryShape = {
  deliveryType: z.enum(["LIVRAISON", "MAGASIN"]),
  deliveryDate: z.string().min(1, "La date de livraison est requise"),
  deliveryTime: z.string().optional(),
  deliveryZone: z.string().optional(),
  deliveryPrice: z.coerce.number().min(0).optional(),
  deliveryAddress: z.string().optional(),
  deliveryNotes: z.string().optional(),
};

const itemSchema = z.object({
  bouquetId: z
    .string()
    .refine(
      (val) =>
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          val,
        ),
      "Sélectionnez un bouquet dans la liste",
    ),
  bouquetName: z.string().min(1),
  bouquetImage: z.string().optional(),
  productType: z.enum(["BOUQUET", "CUSTOM"]).optional(),
  quantity: z.number().min(1, "Quantité minimum 1"),
  unitPrice: z.number().min(0, "Prix invalide"),
});

// ─── Flux 1 : DRAFT ───────────────────────────────────────────────────────────

export const draftOrderSchema = z
  .object({
    ...customerShape,
    ...deliveryShape,
    orderSource: z.enum(["PHONE", "MAGASIN"]),
    items: z.array(itemSchema).optional(),
    totalAmount: z.number().min(0).optional(),
    notes: z.string().optional(),
  })
  .refine(
    (data) => data.deliveryType !== "LIVRAISON" || !!data.deliveryZone,
    { message: "La zone de livraison est requise", path: ["deliveryZone"] },
  );

export const depositSchema = z.object({
  amount: z
    .number({ error: "Le montant est requis" })
    .min(0.01, "Le montant doit être supérieur à 0"),
  notes: z.string().optional(),
});

export type DraftOrderFormValues = z.infer<typeof draftOrderSchema>;
export type DepositFormValues = z.infer<typeof depositSchema>;

// ─── Flux 2 : Commande directe ────────────────────────────────────────────────

export const directOrderSchema = z
  .object({
    ...customerShape,
    ...deliveryShape,
    orderSource: z.enum(["PHONE", "MAGASIN"]),
    items: z.array(itemSchema).min(1, "Au moins un article est requis"),
    totalAmount: z.number().min(0),
    paymentMethod: z.enum(["CASH", "CARD", "VIREMENT", "CHEQUE"]),
    amountPaid: z
      .number({ error: "Le montant payé est requis" })
      .min(0.01, "Le montant doit être supérieur à 0"),
    discountAmount: z.number().min(0).optional(),
    paymentNotes: z.string().optional(),
    notes: z.string().optional(),
  })
  .refine(
    (data) => data.deliveryType !== "LIVRAISON" || !!data.deliveryZone,
    { message: "La zone de livraison est requise", path: ["deliveryZone"] },
  );

export type DirectOrderFormValues = z.infer<typeof directOrderSchema>;
