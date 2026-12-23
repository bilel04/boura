import { z } from "zod";
import { parsePhoneNumberFromString } from "libphonenumber-js/min";
import { DeliveryType } from "../api/types";

// Messages d'erreur en français
const required = "Ce champ est requis";
const invalidEmail = "Email invalide";
const invalidPhone = "Numéro invalide. Ex: 23 345 678 ou +33 6 12 34 56 78";
const minLength = (min: number) => `Minimum ${min} caractères`;

// Mêmes règles que l'API : un numéro sans indicatif est tunisien
export const phoneOf = (value: string) => parsePhoneNumberFromString(value, "TN");
// Regex pour date dd/MM/yyyy
const DATE_REGEX = /^\d{2}\/\d{2}\/\d{4}$/;

// Schema étape 1: Informations personnelles
export const step1Schema = z.object({
  firstName: z.string().min(1, required).min(2, minLength(2)),
  lastName: z.string().min(1, required).min(2, minLength(2)),
  email: z.string().min(1, required).email(invalidEmail),
  phone: z
    .string()
    .min(1, required)
    .refine((value) => phoneOf(value)?.isValid() ?? false, invalidPhone),
});

// Schema étape 2: Mode de récupération, adresse (optionnelle), date et heure
export const step2Schema = z.object({
  deliveryType: z.enum(
    [DeliveryType.LIVRAISON, DeliveryType.MAGASIN],
    required,
  ),
  address: z.string().optional(),
  deliveryZone: z.string().optional(),
  deliveryDate: z
    .string()
    .min(1, required)
    .regex(DATE_REGEX, "Format requis: jj/MM/aaaa"),
  slotId: z.string().min(1, required),
});

// Schema étape 3: Paiement + notes (optionnel)
export const step3Schema = z.object({
  deliveryNotes: z.string().optional(),
  paymentMethod: z.enum(["cash_on_delivery", "bank_transfer"]),
});

// Schema complet formulaire avec validation conditionnelle de l'adresse
export const checkoutFormSchema = z
  .object({
    ...step1Schema.shape,
    ...step2Schema.shape,
    ...step3Schema.shape,
  })
  .refine(
    (data) => {
      if (data.deliveryType === "LIVRAISON") {
        return data.address && data.address.trim().length >= 5;
      }
      return true;
    },
    {
      message: "Adresse requise pour la livraison (minimum 5 caractères)",
      path: ["address"],
    },
  )
  .refine(
    // La personne jointe à la livraison est en Tunisie
    (data) =>
      data.deliveryType !== DeliveryType.LIVRAISON ||
      phoneOf(data.phone)?.countryCallingCode === "216",
    { message: "Pour une livraison, un numéro tunisien est nécessaire", path: ["phone"] },
  )
  .refine(
    (data) => {
      if (data.deliveryType === DeliveryType.LIVRAISON && !data.deliveryZone) {
        return false;
      }
      return true;
    },
    {
      message: "La zone de livraison est requise",
      path: ["deliveryZone"],
    },
  );

export type CheckoutFormSchema = z.infer<typeof checkoutFormSchema>;
