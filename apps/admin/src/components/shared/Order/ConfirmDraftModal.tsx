"use client";

import { useExtraKeyframes } from "@/hooks/useExtraKeyframes";
import { formatPrice } from "@/lib/format";
import { useConfirmDraftWithItems } from "@/queries/order-creation";
import {
  walkInItemsSchema,
  walkInPaymentSchema,
  type WalkInItemsFormValues,
  type WalkInPaymentFormValues,
} from "@/schemas/order.schema";
import type { Order } from "@/types";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CheckCircle,
  ChevronLeft,
  Loader2,
  Package,
  ShoppingBag,
  X
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Step3Items } from "./Step3Items";

// ─── Types ────────────────────────────────────────────────────────────────────

interface ConfirmDraftModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly order: Order;
}

type Step = 1 | 2;
type Direction = "forward" | "backward";

// ─── Small helpers (mirrors CreateWalkInOrderModal) ───────────────────────────

function Field({
  children,
  index,
}: {
  readonly children: React.ReactNode;
  readonly index: number;
}) {
  return (
    <div
      style={{
        animation: "fade-in-up 0.4s ease-out both",
        animationDelay: `${index * 0.06}s`,
      }}
    >
      {children}
    </div>
  );
}

function StepWrapper({
  children,
  direction,
}: {
  readonly children: React.ReactNode;
  readonly direction: Direction;
}) {
  return (
    <div
      style={{
        animation: `${
          direction === "forward" ? "step-enter-forward" : "step-enter-backward"
        } 0.26s cubic-bezier(0.22, 1, 0.36, 1) both`,
      }}
    >
      {children}
    </div>
  );
}

function ErrorMsg({ msg }: { readonly msg: string }) {
  return (
    <p
      className="text-error text-xs mt-1"
      style={{ animation: "error-pop 0.2s ease-out both" }}
    >
      {msg}
    </p>
  );
}

// ─── Stepper (2 steps) ────────────────────────────────────────────────────────

const STEPS = ["Articles", "Paiement"] as const;

function Stepper({ current }: { readonly current: Step }) {
  return (
    <div className="flex items-center mb-6">
      {STEPS.map((label, i) => {
        const step = (i + 1) as Step;
        const done = step < current;
        const active = step === current;
        return (
          <div key={step} className="flex items-center flex-1 last:flex-none">
            <div className="flex flex-col items-center gap-1">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold transition-all duration-300 ${
                  done
                    ? "bg-primary text-on-primary"
                    : active
                      ? "bg-primary-container text-on-primary-container ring-2 ring-primary scale-110"
                      : "bg-surface-container text-on-surface-variant"
                }`}
                style={
                  done
                    ? { animation: "scale-in 0.3s ease-out both" }
                    : undefined
                }
              >
                {done ? <CheckCircle className="w-4 h-4" /> : step}
              </div>
              <span
                className={`text-xs whitespace-nowrap transition-colors duration-200 ${
                  active ? "text-primary font-medium" : "text-on-surface-variant"
                }`}
              >
                {label}
              </span>
            </div>
            {step < STEPS.length && (
              <div
                className="h-px flex-1 mx-2 mb-5"
                style={{
                  backgroundColor: done
                    ? "var(--color-primary)"
                    : "var(--color-outline-variant)",
                  transition: "background-color 0.4s ease",
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Step 2 : Paiement ────────────────────────────────────────────────────────

const PAYMENT_STATUSES = [
  { value: "PAID", label: "Payé" },
  { value: "PARTIAL", label: "Partiel" },
  { value: "PENDING", label: "Non payé" },
] as const;

interface Step2PaymentProps {
  readonly control: ReturnType<typeof useForm<WalkInPaymentFormValues>>["control"];
  readonly register: ReturnType<typeof useForm<WalkInPaymentFormValues>>["register"];
  readonly errors: ReturnType<typeof useForm<WalkInPaymentFormValues>>["formState"]["errors"];
  readonly computedTotal: number;
  readonly deliveryPrice: number;
  readonly onBack: () => void;
  readonly onSubmit: () => void;
  readonly isPending: boolean;
}

function Step2Payment({
  control,
  register,
  errors,
  computedTotal,
  deliveryPrice,
  onBack,
  onSubmit,
  isPending,
}: Step2PaymentProps) {
  const paymentStatus = useWatch({ control, name: "paymentStatus" });
  const discount = useWatch({ control, name: "discount" }) || 0;
  const finalTotal = Math.max(0, computedTotal + Number(deliveryPrice) - discount);

  const [totalKey, setTotalKey] = useState(0);
  const prevTotal = useRef(finalTotal);
  useEffect(() => {
    if (finalTotal !== prevTotal.current) {
      prevTotal.current = finalTotal;
      setTotalKey((k) => k + 1);
    }
  }, [finalTotal]);

  return (
    <div className="space-y-5">
      <Field index={0}>
        <h3 className="text-sm font-semibold text-on-surface flex items-center gap-2">
          <ShoppingBag className="w-4 h-4" />
          Paiement
        </h3>
      </Field>

      <Field index={1}>
        <div className="p-3 bg-surface-container rounded-lg space-y-1.5 text-sm">
          <div className="flex justify-between text-on-surface-variant">
            <span>Sous-total</span>
            <span>{formatPrice(computedTotal)}</span>
          </div>
          {discount > 0 && (
            <div
              className="flex justify-between text-error"
              style={{ animation: "fade-in-up 0.2s ease-out both" }}
            >
              <span>Remise</span>
              <span>- {formatPrice(discount)}</span>
            </div>
          )}
          {deliveryPrice > 0 && (
            <div className="flex justify-between text-on-surface-variant">
              <span>Livraison</span>
              <span>{formatPrice(deliveryPrice)}</span>
            </div>
          )}
          <div className="flex justify-between font-semibold text-on-surface border-t border-outline-variant pt-1.5">
            <span>Total à payer</span>
            <span
              key={totalKey}
              className="text-primary"
              style={{ animation: "scale-in 0.22s ease-out both" }}
            >
              {formatPrice(finalTotal)}
            </span>
          </div>
        </div>
      </Field>

      <Field index={2}>
        <label className="text-xs text-on-surface-variant mb-1 block">
          Remise (TND){" "}
          <span className="text-on-surface-variant">(optionnel)</span>
        </label>
        <input
          type="number"
          min={0}
          step="0.01"
          placeholder="0.00"
          {...register("discount", { valueAsNumber: true })}
          className="input-field w-full"
        />
        {errors.discount && <ErrorMsg msg={errors.discount.message ?? "Ce champ est requis"} />}
      </Field>

      <Field index={3}>
        <label className="text-xs text-on-surface-variant mb-2 block">
          Statut du paiement *
        </label>
        <div className="grid grid-cols-3 gap-2">
          {PAYMENT_STATUSES.map(({ value, label }) => (
            <label
              key={value}
              className={`flex items-center justify-center gap-2 p-3 rounded-lg border cursor-pointer transition-colors ${
                paymentStatus === value
                  ? "border-primary bg-primary/5"
                  : "border-outline-variant hover:bg-surface-container"
              }`}
            >
              <input
                type="radio"
                value={value}
                {...register("paymentStatus")}
                className="sr-only"
              />
              <span className="text-sm">{label}</span>
            </label>
          ))}
        </div>
        {errors.paymentStatus && (
          <ErrorMsg msg={errors.paymentStatus.message ?? "Ce champ est requis"} />
        )}
      </Field>

      {paymentStatus && paymentStatus !== "PENDING" && (
        <Field index={4}>
          <label className="text-xs text-on-surface-variant mb-1 block">
            Montant payé (TND) <span className="text-error">*</span>
          </label>
          <input
            type="number"
            min={0}
            step="0.01"
            placeholder="0.00"
            {...register("paidAmount", { valueAsNumber: true })}
            className="input-field w-full"
          />
          {errors.paidAmount && <ErrorMsg msg={errors.paidAmount.message ?? "Ce champ est requis"} />}
        </Field>
      )}

      <Field index={5}>
        <label className="text-xs text-on-surface-variant mb-1 block">
          Notes paiement{" "}
          <span className="text-on-surface-variant">(optionnel)</span>
        </label>
        <input
          {...register("paymentNotes")}
          placeholder="Ex: Rendu monnaie 5 TND"
          className="input-field w-full"
        />
      </Field>

      <Field index={6}>
        <div className="flex items-center gap-3 pt-4 border-t border-outline-variant">
          <button
            type="button"
            onClick={onBack}
            className="btn-secondary flex items-center gap-1.5 px-4 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            Retour
          </button>
          <div className="flex-1" />
          <button
            type="button"
            onClick={onSubmit}
            disabled={isPending}
            className="btn-primary px-6 flex items-center gap-1.5 cursor-pointer"
          >
            {isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Traitement...
              </>
            ) : (
              "Confirmer"
            )}
          </button>
        </div>
      </Field>
    </div>
  );
}

// ─── Main Modal ───────────────────────────────────────────────────────────────

export function ConfirmDraftModal({
  open,
  onClose,
  order,
}: ConfirmDraftModalProps) {
  useExtraKeyframes();

  const [step, setStep] = useState<Step>(1);
  const [direction, setDirection] = useState<Direction>("forward");
  const [stepKey, setStepKey] = useState(0);
  const [isClosing, setIsClosing] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const { mutateAsync: confirmAsync, isPending } = useConfirmDraftWithItems(
    order.id,
  );

  const itemsForm = useForm<WalkInItemsFormValues>({
    resolver: zodResolver(walkInItemsSchema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: { items: [] },
  });

  const paymentForm = useForm<WalkInPaymentFormValues>({
    resolver: zodResolver(walkInPaymentSchema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: {
      paymentStatus: undefined,
      discount: 0,
      paidAmount: 0,
      paymentNotes: "",
    },
  });

  const items = useWatch({ control: itemsForm.control, name: "items" });
  const computedTotal = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0,
  );
  const deliveryPrice = Number(order.deliveryPrice) ? Number(order.deliveryPrice) : 0;

  // ── Navigation ──────────────────────────────────────────────────────────────

  async function goNext() {
    const isValid = await itemsForm.trigger();
    if (!isValid) return;
    setDirection("forward");
    setStepKey((k) => k + 1);
    setStep(2);
  }

  function goBack() {
    setDirection("backward");
    setStepKey((k) => k + 1);
    setStep(1);
    setServerError(null);
  }

  // ── Submit ──────────────────────────────────────────────────────────────────

  async function handleSubmit() {
    const isValid = await paymentForm.trigger();
    if (!isValid) return;

    const itemsValues = itemsForm.getValues();
    const paymentValues = paymentForm.getValues();

    try {
      await confirmAsync({
        items: itemsValues.items.map(({ thumbnail, ...item }) => ({
          productType: item.productType,
          bouquetId: item.productType === "BOUQUET" ? item.bouquetId : undefined,
          bouquetName: item.bouquetName,
          customComposition:
            item.productType === "CUSTOM" ? item.customComposition : undefined,
          saveBouquet: item.saveBouquet ?? undefined,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        })),
        paymentAmount: paymentValues.paidAmount,
        paymentStatus: paymentValues.paymentStatus,
        discountAmount: paymentValues.discount || undefined,
        paymentNotes: paymentValues.paymentNotes || undefined,
      });

      toast.success("Commande confirmée avec succès");
      handleClose();
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : "Une erreur est survenue",
      );
    }
  }

  // ── Animated close ──────────────────────────────────────────────────────────

  function triggerClose() {
    setIsClosing(true);
    setTimeout(() => {
      setIsClosing(false);
      handleClose();
    }, 160);
  }

  function handleClose() {
    itemsForm.reset();
    paymentForm.reset();
    setStep(1);
    setStepKey(0);
    setDirection("forward");
    setServerError(null);
    onClose();
  }

  const titles: Record<Step, string> = {
    1: "Articles de la commande",
    2: "Récapitulatif & paiement",
  };

  if (!open && !isClosing) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onMouseDown={(e) => e.stopPropagation()}
      style={{
        background: "rgba(0,0,0,0.45)",
        animation: isClosing
          ? "fade-in 0.16s ease-in reverse both"
          : "fade-in 0.2s ease-out both",
      }}
    >
      <div
        className="bg-surface-container-lowest border border-outline-variant rounded-xl w-full max-w-lg max-h-[90vh] flex flex-col shadow-lg"
        style={{
          animation: isClosing
            ? "fade-in-scale 0.14s ease-in reverse both"
            : "fade-in-scale 0.24s cubic-bezier(0.22, 1, 0.36, 1) both",
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-6 py-4 border-b border-outline-variant shrink-0"
          style={{ animation: "fade-in-up 0.3s ease-out 0.08s both" }}
        >
          <div className="flex items-center gap-3">
            <Package className="w-4 h-4 text-primary" />
            <div>
              <h2 className="text-sm font-semibold text-on-surface">
                Choisir un bouquet
              </h2>
              <p className="text-xs text-on-surface-variant">{titles[step]}</p>
            </div>
          </div>
          <button
            onClick={triggerClose}
            className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          <div style={{ animation: "fade-in-up 0.3s ease-out 0.14s both" }}>
            <Stepper current={step} />
          </div>

          <StepWrapper key={stepKey} direction={direction}>
            {step === 1 && (
              <Step3Items
                watch={itemsForm.watch}
                setValue={itemsForm.setValue}
                errors={itemsForm.formState.errors}
                onBack={triggerClose}
                onNext={goNext}
              />
            )}

            {step === 2 && (
              <>
                <Step2Payment
                  control={paymentForm.control}
                  register={paymentForm.register}
                  errors={paymentForm.formState.errors}
                  computedTotal={computedTotal}
                  deliveryPrice={deliveryPrice}
                  onBack={goBack}
                  onSubmit={handleSubmit}
                  isPending={isPending}
                />
                {serverError && (
                  <p
                    className="text-error text-xs text-center mt-3"
                    style={{ animation: "error-pop 0.2s ease-out both" }}
                  >
                    {serverError}
                  </p>
                )}
              </>
            )}
          </StepWrapper>
        </div>
      </div>
    </div>
  );
}
