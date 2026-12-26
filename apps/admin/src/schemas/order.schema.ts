import { z } from "zod";
import { DELIVERY_TYPES, ORDER_SOURCES, PRODUCT_TYPES } from "@/lib/enums";
import { parsePhoneNumberFromString } from "libphonenumber-js/min";

// Mêmes règles que l'API : un numéro sans indicatif est tunisien
const phoneOf = (value: string) => parsePhoneNumberFromString(value, "TN");
const buyerPhone = z
  .string()
  .refine((value) => phoneOf(value)?.isValid() ?? false, "Numéro invalide. Ex: 23345678 ou +33 6 12 34 56 78");

const giftShape = {
  slotId: z.string().optional(),
  isGift: z.boolean().optional(),
  recipientName: z.string().max(100).optional(),
  recipientPhone: z.string().optional(),
  cardMessage: z.string().max(300, "300 caractères au plus").optional(),
  cardAnonymous: z.boolean().optional(),
};

function checkDelivery(
  data: {
    deliveryType: string; deliveryZone?: string;
    isGift?: boolean; recipientName?: string; recipientPhone?: string;
  },
  ctx: z.RefinementCtx,
) {
  const delivered = data.deliveryType === "LIVRAISON";
  const issue = (path: string, message: string) => ctx.addIssue({ path: [path], code: "custom", message });
  if (delivered && !data.deliveryZone) issue("deliveryZone", "La zone de livraison est requise");
  if (!data.isGift) return;
  if (delivered && !data.recipientName?.trim()) issue("recipientName", "Indiquez qui reçoit");
  const phone = data.recipientPhone?.trim();
  if ((delivered || phone) && !(phone && phoneOf(phone)?.isValid() && phoneOf(phone)?.countryCallingCode === "216")) {
    issue("recipientPhone", "Numéro tunisien attendu. Ex: 23345678");
  }
}

// STEP 1
// STEP 2
export const orderSchema = z
  .object({
    customerName: z.string().min(1, "Le nom est requis"),
    customerPhone: buyerPhone,
    ...giftShape,
    customerEmail: z
      .email({ error: "Adresse e-mail invalide" })
      .optional()
      .or(z.literal("")),

    deliveryType: z.enum(DELIVERY_TYPES),
    deliveryDate: z.string().min(1, "La date de livraison est requise"),
    deliveryTime: z.string().optional(),
    orderSource: z.enum(ORDER_SOURCES),
    deliveryZone: z.string().optional(),
    deliveryAddress: z.string().optional(),
    deliveryNotes: z.string().optional(),
    notes: z.string().optional(),
  })
  .superRefine(checkDelivery);

export type OrderFormValues = z.infer<typeof orderSchema>;

// STEP 3
export const depositSchema = z.object({
  amount: z
    .number({ error: "Le montant est requis" })
    .min(0.01, "Le montant doit être supérieur à 0"),
  notes: z.string().optional(),
});

export type DepositFormValues = z.infer<typeof depositSchema>;

// ─── Walk-in : Step 1 & 2 (order info) ───────────────────────────────────────

export const walkInOrderSchema = z
  .object({
    customerName: z.string().min(1, "Le nom est requis"),
    customerPhone: buyerPhone,
    ...giftShape,
    customerEmail: z
      .email({ error: "Adresse e-mail invalide" })
      .optional()
      .or(z.literal("")),

    deliveryType: z.enum(DELIVERY_TYPES),
    deliveryDate: z.string().min(1, "La date est requise"),
    deliveryTime: z.string().optional(),
    orderSource: z.enum(ORDER_SOURCES),
    deliveryPrice: z.number().min(0).optional(),
    deliveryZone: z.string().optional(),
    deliveryAddress: z.string().optional(),
    deliveryNotes: z.string().optional(),
    notes: z.string().optional(),
  })
  .superRefine(checkDelivery);

export type WalkInOrderFormValues = z.infer<typeof walkInOrderSchema>;

// ─── Walk-in : Step 3 (items) ─────────────────────────────────────────────────

export const compositionItemSchema = z.object({
  productId: z.uuid({ error: "ID produit invalide" }),
  productName: z.string().min(1),
  quantity: z.number().int().min(1, "Minimum 1"),
  unitPrice: z.number().min(0, "Prix invalide"),
});

export type CompositionItemFormValues = z.infer<typeof compositionItemSchema>;

export const saveBouquetSchema = z.object({
  name: z.string().min(2, "Le nom doit faire au moins 2 caractères"),
  categoryId: z.uuid({ error: "Catégorie invalide" }),
  description: z.string().optional(),
  price: z.number().min(0).optional(),
});

export type SaveBouquetFormValues = z.infer<typeof saveBouquetSchema>;

const walkInItemSchema = z
  .object({
    productType: z.enum(PRODUCT_TYPES),
    bouquetId: z.string().optional(),
    bouquetName: z.string().min(1, "Le nom de l'article est requis"),
    unitPrice: z
      .number({ error: "Le prix est requis" })
      .positive("Le prix doit être supérieur à 0"),
    quantity: z
      .number({ error: "La quantité est requise" })
      .int()
      .min(1, "La quantité doit être au moins 1"),
    thumbnail: z.string().optional(),
    customComposition: z.array(compositionItemSchema).optional(),
    saveBouquet: saveBouquetSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.productType === "BOUQUET" && !data.bouquetId) {
      ctx.addIssue({
        path: ["bouquetId"],
        code: "custom",
        message: "Le bouquet est requis",
      });
    }
    if (
      data.productType === "CUSTOM" &&
      (!data.customComposition || data.customComposition.length === 0)
    ) {
      ctx.addIssue({
        path: ["customComposition"],
        code: "custom",
        message: "Ajoutez au moins un produit à la composition",
      });
    }
  });

export const walkInItemsSchema = z.object({
  items: z.array(walkInItemSchema).min(1, "Ajoutez au moins un article"),
});

export type WalkInItemsFormValues = z.infer<typeof walkInItemsSchema>;

// ─── Walk-in : Step 4 (payment) ───────────────────────────────────────────────

export const walkInPaymentSchema = z
  .object({
    discount: z.number().min(0).optional(),
    paymentStatus: z.enum(["PAID", "PARTIAL", "PENDING"] as const, {
      error: "Le statut de paiement est requis",
    }),
    paidAmount: z.number().min(0, "Le montant ne peut pas être négatif"),
    paymentNotes: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.paymentStatus === "PAID" && data.paidAmount <= 0) {
      ctx.addIssue({
        path: ["paidAmount"],
        code: "custom",
        message: "Le montant payé est requis pour une commande soldée",
      });
    }
    if (data.paymentStatus === "PARTIAL" && data.paidAmount <= 0) {
      ctx.addIssue({
        path: ["paidAmount"],
        code: "custom",
        message: "Saisissez le montant partiel reçu",
      });
    }
  });

export type WalkInPaymentFormValues = z.infer<typeof walkInPaymentSchema>;
