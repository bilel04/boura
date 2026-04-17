import { z } from "zod";

const phoneRegex = /^\d{2}\s?\d{3}\s?\d{3}$/;

// ─── Shared shapes ────────────────────────────────────────────────────────────

const customerShape = {
  customerName: z.string().min(2, "Le nom doit contenir au moins 2 caractères"),
  customerEmail: z
    .string()
    .email("Email invalide")
    .optional()
    .or(z.literal("")),
  customerPhone: z
    .string()
    .refine((val) => phoneRegex.test(val), "Format invalide. Ex: 23345678"),
};

// deliveryPrice supprimé — calculé côté backend
// items supprimé du DRAFT — pas d'articles à la réservation
const deliveryShape = {
  deliveryType: z.enum(["LIVRAISON", "MAGASIN"]),
  deliveryDate: z.string().min(1, "La date de livraison est requise"),
  deliveryTime: z.string().optional(),
  deliveryZone: z.string().optional(),
  deliveryAddress: z.string().optional(),
  deliveryNotes: z.string().optional(),
};

// ─── DRAFT schema ─────────────────────────────────────────────────────────────

export const draftOrderSchema = z
  .object({
    ...customerShape,
    ...deliveryShape,
    orderSource: z.enum(["PHONE", "MAGASIN"]),
    notes: z.string().optional(),
  })
  .refine(
    (d) =>
      d.deliveryType !== "LIVRAISON" ||
      (!!d.deliveryZone && d.deliveryZone.length > 0),
    { message: "La zone de livraison est requise", path: ["deliveryZone"] },
  );

export type DraftOrderFormValues = z.infer<typeof draftOrderSchema>;

// ─── Deposit schema ───────────────────────────────────────────────────────────

export const depositSchema = z.object({
  amount: z
    .number({ error: "Le montant est requis" })
    .min(0.01, "Le montant doit être supérieur à 0"),
  notes: z.string().optional(),
});

export type DepositFormValues = z.infer<typeof depositSchema>;

// ─── Items schema (utilisé dans DIRECT uniquement) ────────────────────────────

export const itemSchema = z.object({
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
  productType: z.enum(["BOUQUET", "CUSTOM"]).default("BOUQUET"),
  quantity: z.number().min(1, "Quantité minimum 1"),
  unitPrice: z.number().min(0, "Prix invalide"),
});

export type OrderItemFormValues = z.infer<typeof itemSchema>;

// ─── DIRECT schema ────────────────────────────────────────────────────────────

export const directOrderSchema = z
  .object({
    ...customerShape,
    ...deliveryShape,
    orderSource: z.enum(["PHONE", "MAGASIN"]),
    items: z.array(itemSchema).min(1, "Au moins un article est requis"),
    paymentMethod: z.enum(["CASH", "CARD", "VIREMENT", "CHEQUE"]),
    amountPaid: z
      .number({ error: "Le montant payé est requis" })
      .min(0.01, "Le montant doit être supérieur à 0"),
    discountAmount: z.number().min(0).optional(),
    paymentNotes: z.string().optional(),
    notes: z.string().optional(),
  })
  .refine(
    (d) =>
      d.deliveryType !== "LIVRAISON" ||
      (!!d.deliveryZone && d.deliveryZone.length > 0),
    { message: "La zone de livraison est requise", path: ["deliveryZone"] },
  );

export type DirectOrderFormValues = z.infer<typeof directOrderSchema>;
