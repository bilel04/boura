"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2, Tag } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { formatPrice } from "@/lib/format";
import type { Order } from "@/types";
import { useApplyDiscount } from "@/queries/payments";

// ─── Schema ───────────────────────────────────────────────────────────────────

const discountSchema = z.object({
  discountType: z.enum(["AMOUNT", "PERCENT"]),
  discountValue: z
    .number({ error: "Valeur requise" })
    .min(0.01, "La valeur doit être supérieure à 0"),
  discountNotes: z.string().optional(),
});

type DiscountFormValues = z.infer<typeof discountSchema>;

// ─── Component ────────────────────────────────────────────────────────────────

interface ApplyDiscountModalProps {
  order: Order;
  open: boolean;
  onClose: () => void;
}

export function ApplyDiscountModal({
  order,
  open,
  onClose,
}: ApplyDiscountModalProps) {
  const { mutate, isPending } = useApplyDiscount(order.id);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<DiscountFormValues>({
    resolver: zodResolver(discountSchema),
    defaultValues: {
      discountType: "AMOUNT",
      discountValue: 0,
      discountNotes: "",
    },
  });

  const discountType = watch("discountType");
  const discountValue = watch("discountValue") ?? 0;

  // Calcul en temps réel du montant remisé et du final_amount
  const payableBase = order.totalAmount + (order?.deliveryPrice ?? 0);

  const discountAmount =
    discountType === "PERCENT"
      ? Math.round((payableBase * discountValue) / 100) / 100
      : discountValue;

  const newFinalAmount = Math.max(0, payableBase - discountAmount);

  // Pré-remplir si une remise existe déjà
  useEffect(() => {
    if (open && order.discountAmount > 0) {
      setValue("discountType", "AMOUNT");
      setValue("discountValue", order.discountAmount);
      setValue("discountNotes", order.discountNotes ?? "");
    }
  }, [open, order, setValue]);

  function onSubmit(values: DiscountFormValues) {
    // On envoie toujours le montant en TND — le % est converti ici
    mutate(
      {
        discountAmount: discountAmount,
        discountNotes: values.discountNotes || undefined,
      },
      {
        onSuccess: () => {
          toast.success("Remise appliquée");
          reset();
          onClose();
        },
        onError: () => {
          toast.error("Erreur lors de l'application de la remise");
        },
      },
    );
  }

  function handleClose() {
    reset();
    onClose();
  }

  // Guard — remise impossible sur commande annulée ou livrée
  const isDisabled =
    order.status === "CANCELLED" ||
    order.status === "DELIVERED" ||
    order.paymentStatus === "PAID";

  return (
    <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Tag className="h-4 w-4" />
            Appliquer une remise
          </DialogTitle>
        </DialogHeader>

        {isDisabled ? (
          <p className="text-sm text-muted-foreground py-4">
            Impossible d&apos;appliquer une remise sur une commande{" "}
            {order.paymentStatus === "PAID"
              ? "payée"
              : order.status === "CANCELLED"
                ? "annulée"
                : "livrée"}
            .
          </p>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 py-2">
            {/* Type de remise */}
            <div className="space-y-1.5">
              <Label>Type de remise</Label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { value: "AMOUNT", label: "Montant (TND)", icon: "TND" },
                    { value: "PERCENT", label: "Pourcentage (%)", icon: "%" },
                  ] as const
                ).map((opt) => (
                  <label
                    key={opt.value}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border cursor-pointer transition-colors ${
                      discountType === opt.value
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-border/80"
                    }`}
                  >
                    <input
                      type="radio"
                      value={opt.value}
                      {...register("discountType")}
                      className="sr-only"
                    />
                    <span
                      className={`text-xs font-bold w-6 h-6 rounded flex items-center justify-center ${
                        discountType === opt.value
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {opt.icon}
                    </span>
                    <span
                      className={`text-sm font-medium ${
                        discountType === opt.value
                          ? "text-primary"
                          : "text-foreground"
                      }`}
                    >
                      {opt.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Valeur */}
            <div className="space-y-1.5">
              <Label htmlFor="discountValue">
                {discountType === "PERCENT"
                  ? "Pourcentage (%)"
                  : "Montant de la remise (TND)"}{" "}
                *
              </Label>
              <div className="relative">
                <input
                  id="discountValue"
                  type="number"
                  min={0}
                  max={discountType === "PERCENT" ? 100 : payableBase}
                  step={discountType === "PERCENT" ? 1 : 0.01}
                  placeholder={discountType === "PERCENT" ? "10" : "0.00"}
                  {...register("discountValue", { valueAsNumber: true })}
                  className="input-field w-full pr-12"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground font-medium">
                  {discountType === "PERCENT" ? "%" : "TND"}
                </span>
              </div>
              {errors.discountValue && (
                <p className="text-xs text-destructive">
                  {errors.discountValue.message}
                </p>
              )}
            </div>

            {/* Aperçu en temps réel */}
            {discountValue > 0 && (
              <div className="rounded-lg bg-muted/50 divide-y border">
                <div className="flex justify-between items-center px-4 py-2.5">
                  <span className="text-xs text-muted-foreground">
                    Total original
                  </span>
                  <span className="text-xs font-medium">
                    {formatPrice(payableBase)}
                  </span>
                </div>
                <div className="flex justify-between items-center px-4 py-2.5">
                  <span className="text-xs text-muted-foreground">
                    Remise appliquée
                    {discountType === "PERCENT" && (
                      <span className="ml-1 text-green-600 font-medium">
                        ({discountValue}%)
                      </span>
                    )}
                  </span>
                  <span className="text-xs font-medium text-green-600">
                    -{formatPrice(discountAmount)}
                  </span>
                </div>
                <div className="flex justify-between items-center px-4 py-2.5 bg-background rounded-b-lg">
                  <span className="text-sm font-semibold">
                    Nouveau total à payer
                  </span>
                  <span className="text-base font-bold text-primary">
                    {formatPrice(newFinalAmount)}
                  </span>
                </div>
              </div>
            )}

            {/* Notes */}
            <div className="space-y-1.5">
              <Label htmlFor="discountNotes">
                Raison de la remise{" "}
                <span className="text-muted-foreground">(optionnel)</span>
              </Label>
              <input
                id="discountNotes"
                {...register("discountNotes")}
                placeholder="Ex: Client fidèle, Promo fête des mères..."
                className="input-field w-full"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={isPending}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={isPending || discountValue <= 0}>
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Appliquer la remise
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
