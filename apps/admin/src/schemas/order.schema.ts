import { z } from "zod";

const phoneRegex = /^\d{2}\s?\d{3}\s?\d{3}$/;

// STEP 1
// STEP 2
export const orderSchema = z
  .object({
    customerName: z.string().min(1, "Le nom est requis"),
    customerPhone: z
      .string()
      .refine((val) => phoneRegex.test(val), "Format invalide. Ex: 23345678"),
    customerEmail: z
      .email({ error: "Email invalide" })
      .optional()
      .or(z.literal("")),

    deliveryType: z.enum(["LIVRAISON", "MAGASIN"]),
    deliveryDate: z.string().min(1, "La date de livraison est requise"),
    deliveryTime: z.string().optional(),
    orderSource: z.enum(["PHONE", "MAGASIN"]),
    deliveryZone: z.string().optional(),
    deliveryAddress: z.string().optional(),
    deliveryNotes: z.string().optional(),
    notes: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.deliveryType === "LIVRAISON" && !data.deliveryZone) {
      ctx.addIssue({
        path: ["deliveryZone"],
        code: z.ZodIssueCode.custom,
        message: "La zone de livraison est requise",
      });
    }
  });

export type OrderFormValues = z.infer<typeof orderSchema>;

// STEP 3
export const depositSchema = z.object({
  amount: z
    .number({ error: "Le montant est requis" })
    .min(0.01, "Le montant doit être supérieur à 0"),
  notes: z.string().optional(),
});

export type DepositFormValues = z.infer<typeof depositSchema>;

// ─── Schemas à ajouter dans order.schema.ts ──────────────────────────────────
// Indépendants du orderSchema (Draft modal) — aucun couplage

// ── Walk-in : Step 1 & 2 (order info) ─────────────────────────────────────────

export const walkInOrderSchema = z
  .object({
    customerName: z.string().min(1, "Le nom est requis"),
    customerPhone: z
      .string()
      .refine((val) => phoneRegex.test(val), "Format invalide. Ex: 23345678"),
    customerEmail: z
      .email({ error: "Email invalide" })
      .optional()
      .or(z.literal("")),

    deliveryType: z.enum(["LIVRAISON", "MAGASIN"]),
    deliveryDate: z.string().min(1, "La date est requise"),
    deliveryTime: z.string().optional(),
    orderSource: z.enum(["PHONE", "MAGASIN"]),
    deliveryPrice: z.number().min(0).optional(),
    deliveryZone: z.string().optional(),
    deliveryAddress: z.string().optional(),
    deliveryNotes: z.string().optional(),
    notes: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.deliveryType === "LIVRAISON" && !data.deliveryZone) {
      ctx.addIssue({
        path: ["deliveryZone"],
        code: z.ZodIssueCode.custom,
        message: "La zone de livraison est requise",
      });
    }
  });

export type WalkInOrderFormValues = z.infer<typeof walkInOrderSchema>;

// ── Walk-in : Step 3 (items) ──────────────────────────────────────────────────

const walkInItemSchema = z.object({
  bouquetId: z.string().min(1, "L'article est requis"),
  bouquetName: z.string().min(1, "Le nom du bouquet est requis"),
  unitPrice: z
    .number({ error: "Le prix est requis" })
    .positive("Le prix doit être supérieur à 0"),
  quantity: z
    .number({ error: "La quantité est requise" })
    .int()
    .min(1, "La quantité doit être au moins 1"),
  productType: z.enum(["BOUQUET", "CUSTOM"]),
  thumbnail: z.string().optional(),
});

export const walkInItemsSchema = z.object({
  items: z.array(walkInItemSchema).min(1, "Ajoutez au moins un article"),
});

export type WalkInItemsFormValues = z.infer<typeof walkInItemsSchema>;

// ── Walk-in : Step 4 (payment) ────────────────────────────────────────────────

export const walkInPaymentSchema = z
  .object({
    discount: z.number().min(0).optional(),
    paymentStatus: z.enum(["PAID", "PARTIAL", "PENDING"], {
      error: "Le statut de paiement est requis",
    }),
    paidAmount: z.number().min(0, "Le montant ne peut pas être négatif"),
    paymentNotes: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.paymentStatus === "PAID" && data.paidAmount <= 0) {
      ctx.addIssue({
        path: ["paidAmount"],
        code: z.ZodIssueCode.custom,
        message: "Le montant payé est requis pour une commande soldée",
      });
    }
    if (data.paymentStatus === "PARTIAL" && data.paidAmount <= 0) {
      ctx.addIssue({
        path: ["paidAmount"],
        code: z.ZodIssueCode.custom,
        message: "Saisissez le montant partiel reçu",
      });
    }
  });

export type WalkInPaymentFormValues = z.infer<typeof walkInPaymentSchema>;
