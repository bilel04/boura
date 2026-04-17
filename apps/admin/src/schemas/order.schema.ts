import { z } from "zod";
const phoneRegex = /^\d{2}\s?\d{3}\s?\d{3}$/;
export const orderSchema = z
  .object({
    // STEP 1 (exemple)
    customerName: z.string().min(1, "Le nom est requis"),
    customerPhone: z
      .string()
      .refine((val) => phoneRegex.test(val), "Format invalide. Ex: 23345678"),

    // STEP 2
    deliveryType: z.enum(["LIVRAISON", "MAGASIN"]),
    deliveryDate: z.string().min(1, "La date de livraison est requise"),
    orderSource: z.enum(["PHONE", "MAGASIN"]),
    deliveryZone: z.string().optional(),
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
