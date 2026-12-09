import { z } from "zod";

// Le slug est généré par l'API et ne change plus : il sert aux liens de filtre.
export const colorSchema = z.object({
  isActive: z.boolean().optional(),
  name: z
    .string()
    .trim()
    .min(2, "Minimum 2 caractères")
    .max(30, "Maximum 30 caractères"),
  hex: z
    .string()
    .trim()
    .regex(
      /^#[0-9a-fA-F]{6}$/,
      "Le code couleur doit être au format #RRGGBB, par exemple #C62828",
    ),
  displayOrder: z
    .number({ error: "L'ordre doit être un nombre" })
    .int("L'ordre doit être un entier")
    .min(0, "L'ordre doit être positif")
    .optional(),
});

export type ColorInput = z.input<typeof colorSchema>;
export type ColorDto = z.output<typeof colorSchema>;
