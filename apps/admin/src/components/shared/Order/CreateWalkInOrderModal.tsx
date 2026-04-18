"use client";

import { formatDate, formatPrice } from "@/lib/format";
import { useDeliveryZones } from "@/queries/delivery-zones";
import {
  useCreateWalkInOrder
} from "@/queries/order-creation";
import {
  walkInItemsSchema,
  walkInOrderSchema,
  walkInPaymentSchema,
  type WalkInItemsFormValues,
  type WalkInOrderFormValues,
  type WalkInPaymentFormValues,
} from "@/schemas/order.schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { French } from "flatpickr/dist/l10n/fr.js";
import {
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MapPin,
  Phone,
  ShoppingBag,
  Store,
  Truck,
  User,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Flatpickr from "react-flatpickr";
import type {
  Control,
  FieldErrors,
  UseFormRegister,
  UseFormSetValue,
  UseFormWatch,
} from "react-hook-form";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Step3Items } from "./Step3Items";

// ─── Extra keyframes (injected once) ─────────────────────────────────────────
// On réutilise les keyframes de globals.css (fade-in, fade-in-up, fade-in-scale,
// scale-in) et on ajoute uniquement ce qui n'existe pas encore.

const EXTRA_KEYFRAMES = `
@keyframes step-enter-forward {
  from { transform: translateX(32px); opacity: 0; }
  to   { transform: translateX(0);    opacity: 1; }
}
@keyframes step-enter-backward {
  from { transform: translateX(-32px); opacity: 0; }
  to   { transform: translateX(0);     opacity: 1; }
}
@keyframes zone-expand {
  from { opacity: 0; max-height: 0;     transform: translateY(-6px); }
  to   { opacity: 1; max-height: 120px; transform: translateY(0);    }
}
@keyframes error-pop {
  from { opacity: 0; transform: translateY(-4px) scale(0.97); }
  to   { opacity: 1; transform: translateY(0)    scale(1);    }
}
`;

function useExtraKeyframes() {
  useEffect(() => {
    if (document.getElementById("walkin-modal-kf")) return;
    const style = document.createElement("style");
    style.id = "walkin-modal-kf";
    style.textContent = EXTRA_KEYFRAMES;
    document.head.appendChild(style);
  }, []);
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface CreateWalkInOrderModalProps {
  open: boolean;
  onClose: () => void;
}

type Step = 1 | 2 | 3 | 4;
type Direction = "forward" | "backward";

// ─── Field — stagger wrapper ──────────────────────────────────────────────────

function Field({
  children,
  index,
}: {
  children: React.ReactNode;
  index: number;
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

// ─── StepWrapper — slide directionnel ────────────────────────────────────────
// On force le remount via `key` dans le parent pour déclencher l'animation CSS.

function StepWrapper({
  children,
  direction,
}: {
  children: React.ReactNode;
  direction: Direction;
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

// ─── Error message ────────────────────────────────────────────────────────────

function ErrorMsg({ msg }: { msg: string }) {
  return (
    <p
      className="text-error text-xs mt-1"
      style={{ animation: "error-pop 0.2s ease-out both" }}
    >
      {msg}
    </p>
  );
}

// ─── Stepper ──────────────────────────────────────────────────────────────────

const STEPS = ["Client", "Livraison", "Articles", "Paiement"] as const;

function Stepper({ current }: { current: Step }) {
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
                  active
                    ? "text-primary font-medium"
                    : "text-on-surface-variant"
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

// ─── Step 1 : Client ──────────────────────────────────────────────────────────

interface Step1Props {
  register: UseFormRegister<WalkInOrderFormValues>;
  errors: FieldErrors<WalkInOrderFormValues>;
  onNext: () => void;
}

function Step1Client({ register, errors, onNext }: Step1Props) {
  return (
    <div className="space-y-5">
      <Field index={0}>
        <h3 className="text-sm font-semibold text-on-surface flex items-center gap-2">
          <User className="w-4 h-4" />
          Informations client
        </h3>
      </Field>

      <Field index={1}>
        <label className="text-xs text-on-surface-variant mb-1 block">
          Nom complet *
        </label>
        <input
          {...register("customerName")}
          placeholder="Ahmed Ben Ali"
          className="input-field w-full"
        />
        {errors.customerName && <ErrorMsg msg={errors.customerName.message!} />}
      </Field>

      <Field index={2}>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-on-surface-variant mb-1 block">
              Téléphone *
            </label>
            <input
              {...register("customerPhone")}
              placeholder="23345678"
              className="input-field w-full"
            />
            {errors.customerPhone && (
              <ErrorMsg msg={errors.customerPhone.message!} />
            )}
          </div>
          <div>
            <label className="text-xs text-on-surface-variant mb-1 block">
              Email <span className="text-on-surface-variant">(optionnel)</span>
            </label>
            <input
              {...register("customerEmail")}
              type="email"
              placeholder="client@email.com"
              className="input-field w-full"
            />
            {errors.customerEmail && (
              <ErrorMsg msg={errors.customerEmail.message!} />
            )}
          </div>
        </div>
      </Field>

      <Field index={3}>
        <NavButtons onNext={onNext} />
      </Field>
    </div>
  );
}

// ─── Step 2 : Livraison + Source + Notes ──────────────────────────────────────

interface Step2Props {
  register: UseFormRegister<WalkInOrderFormValues>;
  errors: FieldErrors<WalkInOrderFormValues>;
  watch: UseFormWatch<WalkInOrderFormValues>;
  setValue: UseFormSetValue<WalkInOrderFormValues>;
  onBack: () => void;
  onNext: () => void;
}

function Step2Delivery({
  register,
  errors,
  watch,
  setValue,
  onBack,
  onNext,
}: Step2Props) {
  const deliveryType = watch("deliveryType");
  const orderSource = watch("orderSource");
  const [zoneVisible, setZoneVisible] = useState(deliveryType === "LIVRAISON");
  const { data: zones, isLoading: zonesLoading } = useDeliveryZones();

  useEffect(() => {
    if (deliveryType === "LIVRAISON") {
      setZoneVisible(true);
    } else {
      setValue("deliveryZone", "", { shouldValidate: false });
      setValue("deliveryAddress", "", { shouldValidate: false });
      // Petit délai pour que la zone disparaisse proprement
      const t = setTimeout(() => setZoneVisible(false), 200);
      return () => clearTimeout(t);
    }
  }, [deliveryType, setValue]);

  return (
    <div className="space-y-5">
      <Field index={0}>
        <h3 className="text-sm font-semibold text-on-surface flex items-center gap-2">
          <MapPin className="w-4 h-4" />
          Livraison
        </h3>
      </Field>

      <Field index={1}>
        <div className="grid grid-cols-2 gap-2">
          {(["LIVRAISON", "MAGASIN"] as const).map((type) => (
            <label
              key={type}
              className={`flex items-center gap-2 p-3 rounded-lg border cursor-pointer transition-colors ${
                deliveryType === type
                  ? "border-primary bg-primary/5"
                  : "border-outline-variant hover:bg-surface-container"
              }`}
            >
              <input
                type="radio"
                value={type}
                {...register("deliveryType")}
                className="sr-only"
              />
              {type === "LIVRAISON" ? (
                <Truck className="w-4 h-4 text-primary" />
              ) : (
                <Store className="w-4 h-4 text-primary" />
              )}
              <span className="text-sm">
                {type === "LIVRAISON" ? "Livraison" : "Retrait magasin"}
              </span>
            </label>
          ))}
        </div>
      </Field>

      <Field index={2}>
        <label className="text-xs text-on-surface-variant mb-1 block">
          Date *
        </label>
        <Flatpickr
          options={{ locale: French, dateFormat: "d/m/Y", minDate: "today" }}
          onChange={(dates) => {
            if (dates[0])
              setValue("deliveryDate", formatDate(dates[0], "dd/MM/yyyy"));
          }}
          className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#2d5f3f] focus:border-transparent transition-all duration-300"
          placeholder="Choisir une date"
        />
        {errors.deliveryDate && (
          <p
            className="mt-1 text-xs text-red-600"
            style={{ animation: "error-pop 0.2s ease-out both" }}
          >
            {errors.deliveryDate.message}
          </p>
        )}
      </Field>

      {/* Zone — conditional expand/collapse */}
      {zoneVisible && (
        <div
          style={{
            animation: `zone-expand 0.22s ease-out both`,
            overflow: "hidden",
          }}
        >
          <label className="text-xs text-on-surface-variant mb-1 block">
            Zone de livraison *
          </label>
          <select
            {...register("deliveryZone")}
            disabled={zonesLoading}
            className="input-field w-full"
            onChange={(e) => {
              register("deliveryZone").onChange(e); // ← garder le comportement RHF
              const selectedZone = zones?.find(
                (z: { id: string; name: string; price: number }) =>
                  z.name === e.target.value,
              );
              setValue("deliveryPrice", selectedZone?.price ?? 0);
            }}
          >
            <option value="">
              {zonesLoading ? "Chargement..." : "Sélectionner une zone"}
            </option>
            {zones?.map((zone: { id: string; name: string; price: number }) => (
              <option key={zone.id} value={zone.name}>
                {zone.name}
                {zone.price > 0
                  ? ` — ${formatPrice(zone.price)}`
                  : " — Gratuit"}
              </option>
            ))}
          </select>
          {errors.deliveryZone && (
            <p
              className="mt-1 text-xs text-red-600"
              style={{ animation: "error-pop 0.2s ease-out both" }}
            >
              {errors.deliveryZone.message}
            </p>
          )}
        </div>
      )}

      <Field index={3}>
        <label className="text-xs text-on-surface-variant mb-1 block">
          Notes livraison{" "}
          <span className="text-on-surface-variant">(optionnel)</span>
        </label>
        <input
          {...register("deliveryNotes")}
          placeholder="Ex: Appeler avant de livrer"
          className="input-field w-full"
        />
      </Field>

      <Field index={4}>
        <h3 className="text-sm font-semibold text-on-surface flex items-center gap-2 mb-2">
          <Phone className="w-4 h-4" />
          Origine de la commande
        </h3>
        <div className="grid grid-cols-2 gap-2">
          {(["PHONE", "MAGASIN"] as const).map((src) => (
            <label
              key={src}
              className={`flex items-center gap-2 p-3 rounded-lg border cursor-pointer transition-colors ${
                orderSource === src
                  ? "border-primary bg-primary/5"
                  : "border-outline-variant hover:bg-surface-container"
              }`}
            >
              <input
                type="radio"
                value={src}
                {...register("orderSource")}
                className="sr-only"
              />
              {src === "PHONE" ? (
                <Phone className="w-4 h-4 text-primary" />
              ) : (
                <Store className="w-4 h-4 text-primary" />
              )}
              <span className="text-sm">
                {src === "PHONE" ? "Téléphone" : "En boutique"}
              </span>
            </label>
          ))}
        </div>
        {errors.orderSource && <ErrorMsg msg={errors.orderSource.message!} />}
      </Field>

      <Field index={5}>
        <label className="text-xs text-on-surface-variant mb-1 block">
          Notes internes{" "}
          <span className="text-on-surface-variant">(optionnel)</span>
        </label>
        <textarea
          {...register("notes")}
          rows={2}
          placeholder="Ex: Client a demandé un emballage cadeau"
          className="input-field w-full resize-none"
        />
      </Field>

      <Field index={6}>
        <NavButtons onBack={onBack} onNext={onNext} />
      </Field>
    </div>
  );
}

// ─── Step 4 : Paiement ────────────────────────────────────────────────────────

interface Step4Props {
  control: Control<WalkInPaymentFormValues>;
  register: UseFormRegister<WalkInPaymentFormValues>;
  errors: FieldErrors<WalkInPaymentFormValues>;
  computedTotal: number;
  deliveryPrice: number;
  onBack: () => void;
  onSubmit: () => void;
  isPending: boolean;
}

const PAYMENT_STATUSES = [
  { value: "PAID", label: "Payé" },
  { value: "PARTIAL", label: "Partiel" },
  { value: "PENDING", label: "Non payé" },
] as const;

function Step4Payment({
  control,
  register,
  errors,
  computedTotal,
  deliveryPrice,
  onBack,
  onSubmit,
  isPending,
}: Step4Props) {
  const paymentStatus = useWatch({ control, name: "paymentStatus" });
  const paidAmount = useWatch({ control, name: "paidAmount" }) || 0;
  const discount = useWatch({ control, name: "discount" }) || 0;
  const finalTotal = Math.max(
    0,
    computedTotal + Number(deliveryPrice) - discount,
  );

  // Animate total on change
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
            <div
              className="flex justify-between text-on-surface-variant"
              style={{ animation: "fade-in-up 0.2s ease-out both" }}
            >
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
        {errors.discount && <ErrorMsg msg={errors.discount.message!} />}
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
          <ErrorMsg msg={errors.paymentStatus.message!} />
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
          {errors.paidAmount && <ErrorMsg msg={errors.paidAmount.message!} />}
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
        <NavButtons
          onBack={onBack}
          onSubmit={onSubmit}
          isLastStep
          isPending={isPending}
          submitLabel="Confirmer la commande"
        />
      </Field>
    </div>
  );
}

// ─── Nav Buttons ──────────────────────────────────────────────────────────────

interface NavButtonsProps {
  onBack?: () => void;
  onNext?: () => void;
  onSubmit?: () => void;
  isLastStep?: boolean;
  isPending?: boolean;
  submitLabel?: string;
}

function NavButtons({
  onBack,
  onNext,
  onSubmit,
  isLastStep = false,
  isPending = false,
  submitLabel = "Suivant",
}: NavButtonsProps) {
  return (
    <div className="flex items-center gap-3 pt-4 border-t border-outline-variant">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="btn-secondary flex items-center gap-1.5 px-4 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          Retour
        </button>
      )}
      <div className="flex-1" />
      <button
        type="button"
        onClick={isLastStep ? onSubmit : onNext}
        disabled={isPending}
        className="btn-primary px-6 flex items-center gap-1.5 cursor-pointer"
      >
        {isPending ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Traitement...
          </>
        ) : (
          <>
            {submitLabel}
            {!isLastStep && <ChevronRight className="w-4 h-4" />}
          </>
        )}
      </button>
    </div>
  );
}

// ─── Main Modal ───────────────────────────────────────────────────────────────

export function CreateWalkInOrderModal({
  open,
  onClose,
}: CreateWalkInOrderModalProps) {
  useExtraKeyframes();

  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [direction, setDirection] = useState<Direction>("forward");
  const [stepKey, setStepKey] = useState(0);
  const [isClosing, setIsClosing] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const { mutateAsync: createWalkInAsync, isPending } = useCreateWalkInOrder();

  // ── Forms ─────────────────────────────────────────────────────────────────

  const orderForm = useForm<WalkInOrderFormValues>({
    resolver: zodResolver(walkInOrderSchema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: {
      deliveryType: "LIVRAISON",
      orderSource: "PHONE",
      customerName: "",
      customerPhone: "",
      customerEmail: "",
      deliveryDate: "",
      deliveryTime: "",
      deliveryZone: "",
      deliveryAddress: "",
      deliveryNotes: "",
      notes: "",
    },
  });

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

  const orderStepFields: Record<1 | 2, (keyof WalkInOrderFormValues)[]> = {
    1: ["customerName", "customerPhone"],
    2: ["deliveryType", "deliveryDate", "orderSource", "deliveryZone"],
  };

  // ── Navigation ────────────────────────────────────────────────────────────

  async function goNext() {
    if (step === 1 || step === 2) {
      const isValid = await orderForm.trigger(orderStepFields[step as 1 | 2]);
      if (!isValid) return;
    }
    if (step === 3) {
      const isValid = await itemsForm.trigger();
      if (!isValid) return;
    }
    setDirection("forward");
    setStepKey((k) => k + 1);
    setStep((prev) => (prev + 1) as Step);
  }

  function goBack() {
    setDirection("backward");
    setStepKey((k) => k + 1);
    setStep((s) => (s - 1) as Step);
    setServerError(null);
  }

  const items = useWatch({ control: itemsForm.control, name: "items" });
  const deliveryPrice =
    useWatch({ control: orderForm.control, name: "deliveryPrice" }) ?? 0;

  const computedTotal = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0,
  );

  // ── Animated close ────────────────────────────────────────────────────────

  function triggerClose() {
    setIsClosing(true);
    setTimeout(() => {
      setIsClosing(false);
      handleClose();
    }, 160);
  }

  // ── Submit ────────────────────────────────────────────────────────────────

  async function handleSubmit() {
    const isPaymentValid = await paymentForm.trigger();
    if (!isPaymentValid) return;

    const orderValues = orderForm.getValues();
    const itemsValues = itemsForm.getValues();
    const paymentValues = paymentForm.getValues();

    const [day, month, year] = orderValues.deliveryDate.split("/");

    try {
      const order = await createWalkInAsync({
        // order info
        customerName: orderValues.customerName,
        customerEmail: orderValues.customerEmail || undefined,
        customerPhone: orderValues.customerPhone,
        deliveryType: orderValues.deliveryType,
        deliveryDate: `${year}-${month}-${day}`,
        deliveryTime: orderValues.deliveryTime || undefined,
        deliveryZone: orderValues.deliveryZone || undefined,
        deliveryNotes: orderValues.deliveryNotes || undefined,
        orderSource: orderValues.orderSource,
        notes: orderValues.notes || undefined,
        // items
        items: itemsValues.items.map(({ thumbnail, ...rest }) => rest),
        totalAmount: computedTotal,
        paymentAmount: paymentValues.paidAmount,
        discountAmount: paymentValues.discount || undefined,
        paymentNotes: paymentValues.paymentNotes || undefined,
        paymentStatus: paymentValues.paymentStatus,
        paymentType:
          paymentValues.paymentStatus === "PAID" ? "PAYMENT" : "DEPOSIT",
      });

      toast.success(`Commande ${order.orderNumber} confirmée et payée`);
      handleClose();
      router.push(`/orders/${order.id}`);
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : "Une erreur est survenue",
      );
    }
  }

  // ── Close & reset ─────────────────────────────────────────────────────────

  function handleClose() {
    orderForm.reset();
    itemsForm.reset();
    paymentForm.reset();
    setStep(1);
    setStepKey(0);
    setDirection("forward");
    setServerError(null);
    onClose();
  }

  const titles: Record<Step, string> = {
    1: "Informations client",
    2: "Livraison & origine",
    3: "Articles de la commande",
    4: "Récapitulatif & paiement",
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
            <ShoppingBag className="w-4 h-4 text-primary" />
            <div>
              <h2 className="text-sm font-semibold text-on-surface">
                Commande sur place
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

          {/* Step wrapper — re-keyed pour déclencher le slide à chaque changement */}
          <StepWrapper key={stepKey} direction={direction}>
            {step === 1 && (
              <Step1Client
                register={orderForm.register}
                errors={orderForm.formState.errors}
                onNext={goNext}
              />
            )}

            {step === 2 && (
              <Step2Delivery
                register={orderForm.register}
                errors={orderForm.formState.errors}
                watch={orderForm.watch}
                setValue={orderForm.setValue}
                onBack={goBack}
                onNext={goNext}
              />
            )}

            {step === 3 && (
              <Step3Items
                watch={itemsForm.watch}
                setValue={itemsForm.setValue}
                errors={itemsForm.formState.errors}
                onBack={goBack}
                onNext={goNext}
              />
            )}

            {step === 4 && (
              <>
                <Step4Payment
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
