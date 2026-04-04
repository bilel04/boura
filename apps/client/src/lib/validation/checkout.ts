import { z } from 'zod';

// Messages d'erreur en français
const required = 'Ce champ est requis';
const invalidEmail = 'Email invalide';
const invalidPhone = 'Numéro de téléphone invalide';
const minLength = (min: number) => `Minimum ${min} caractères`;

// Regex pour téléphone tunisien
const TUNISIA_PHONE_REGEX = /^(\+216|00216)?[2-9]\d{7}$/;

// Schema étape 1: Informations personnelles
export const step1Schema = z.object({
  firstName: z.string().min(1, required).min(2, minLength(2)),
  lastName: z.string().min(1, required).min(2, minLength(2)),
  email: z.string().min(1, required).email(invalidEmail),
  phone: z
    .string()
    .min(1, required)
    .regex(TUNISIA_PHONE_REGEX, invalidPhone),
});

// Schema étape 2: Adresse de livraison
export const step2Schema = z.object({
  address: z.string().min(1, required).min(5, minLength(5)),
  city: z.string().min(1, required),
  postalCode: z.string().min(1, required).length(4, 'Code postal invalide (4 chiffres)'),
  region: z.string().min(1, required),
});

// Schema étape 3: Notes (optionnel)
export const step3Schema = z.object({
  notes: z.string().optional(),
  paymentMethod: z.enum(['cash_on_delivery', 'bank_transfer']),
});

// Schema complet formulaire
export const checkoutFormSchema = z.object({
  ...step1Schema.shape,
  ...step2Schema.shape,
  ...step3Schema.shape,
});

export type CheckoutFormSchema = z.infer<typeof checkoutFormSchema>;