import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "L’e-mail est requis")
    .email("Adresse e-mail invalide"),
  password: z.string().min(1, "Le mot de passe est requis"),
});

export type LoginDto = z.infer<typeof loginSchema>;

/** Les règles de l'API, écrites une fois : le schéma les vérifie, l'écran les coche. */
export const PASSWORD_RULES: readonly { label: string; test: (value: string) => boolean }[] = [
  { label: "12 caractères", test: (value) => value.length >= 12 },
  { label: "Une majuscule", test: (value) => /[A-Z]/.test(value) },
  { label: "Une minuscule", test: (value) => /[a-z]/.test(value) },
  { label: "Un chiffre", test: (value) => /\d/.test(value) },
  { label: "Un caractère spécial", test: (value) => /[\W_]/.test(value) },
];

const [, ...characterRules] = PASSWORD_RULES;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Le mot de passe actuel est requis"),
    newPassword: z
      .string()
      .min(12, "Le nouveau mot de passe doit contenir au moins 12 caractères")
      .refine(
        (value) => characterRules.every((rule) => rule.test(value)),
        "Ajoutez une majuscule, une minuscule, un chiffre et un caractère spécial",
      ),
    confirmPassword: z.string().min(1, "La confirmation est requise"),
  })
  .refine((values) => values.newPassword !== values.currentPassword, {
    path: ["newPassword"],
    message: "Choisissez un mot de passe différent de l’actuel.",
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Les deux mots de passe ne correspondent pas.",
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
