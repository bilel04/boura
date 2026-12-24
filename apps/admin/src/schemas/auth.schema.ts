import { z } from "zod";

export const LOGIN_ERRORS = {
  invalid: "BOURA_LOGIN_INVALID",
  rateLimited: "BOURA_LOGIN_RATE_LIMITED",
  unavailable: "BOURA_LOGIN_UNAVAILABLE",
} as const;

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "L’e-mail est requis")
    .email("Adresse e-mail invalide"),
  password: z.string().min(1, "Le mot de passe est requis"),
});

export type LoginDto = z.infer<typeof loginSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Le mot de passe actuel est requis"),
    newPassword: z
      .string()
      .min(12, "Le nouveau mot de passe doit contenir au moins 12 caractères")
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).+$/,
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
