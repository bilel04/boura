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
