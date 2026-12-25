import { CreditCard, Banknote, Smartphone } from "lucide-react";
import { z } from "zod";
import type { PaymentMethod } from "@/types";
import { PAYMENT_METHODS } from "@/lib/enums";

// ─── Schemas ──────────────────────────────────────────────────────────────────

export const paymentSchema = z.object({
  amount: z
    .number({ error: "Montant requis" })
    .min(0.01, "Le montant doit être supérieur à 0"),
  discountAmount: z.number().min(0).optional(),
  paymentMethod: z.enum(PAYMENT_METHODS),
  paymentStatus: z.enum(["PAID", "PARTIAL"] as const),
  notes: z.string().optional(),
});

export const depositSchema = z.object({
  amount: z
    .number({ error: "Montant requis" })
    .min(0.01, "Le montant doit être supérieur à 0"),
  notes: z.string().optional(),
});

export type PaymentFormValues = z.infer<typeof paymentSchema>;
export type DepositFormValues = z.infer<typeof depositSchema>;

// ─── Labels & Icons ───────────────────────────────────────────────────────────

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: "Espèces",
  CARD: "Carte",
  VIREMENT: "Virement / versement",
  D17: "D17",
  MANDAT_POSTE: "Mandat poste",
  CHEQUE: "Chèque",
  WESTERN_UNION: "Western Union",
  MONEYGRAM: "MoneyGram",
};

export const PAYMENT_METHOD_ICONS: Record<PaymentMethod, React.ReactNode> = {
  CASH: <Banknote className="h-3.5 w-3.5" />,
  CARD: <CreditCard className="h-3.5 w-3.5" />,
  VIREMENT: <CreditCard className="h-3.5 w-3.5" />,
  D17: <Smartphone className="h-3.5 w-3.5" />,
  MANDAT_POSTE: <Banknote className="h-3.5 w-3.5" />,
  CHEQUE: <Banknote className="h-3.5 w-3.5" />,
  WESTERN_UNION: <Banknote className="h-3.5 w-3.5" />,
  MONEYGRAM: <Banknote className="h-3.5 w-3.5" />,
};
