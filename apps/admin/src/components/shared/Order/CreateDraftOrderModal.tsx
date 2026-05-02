"use client";

import { useExtraKeyframes } from "@/hooks/useExtraKeyframes";
import { ORDER_SOURCES } from "@/lib/enums";
import { formatDate, formatPrice } from "@/lib/format";
import { useDeliveryZones } from "@/queries/delivery-zones";
import {
  useCreateDraftOrder,
  useRecordDeposit,
} from "@/queries/order-creation";
import {
  depositSchema,
  orderSchema,
  type DepositFormValues,
  type OrderFormValues,
} from "@/schemas/order.schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { French } from "flatpickr/dist/l10n/fr.js";
import {
  Calendar,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Facebook,
  Instagram,
  Loader2,
  MapPin,
  Phone,
  Store,
  Truck,
  User,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Flatpickr from "react-flatpickr";
import type {
  FieldErrors,
  UseFormRegister,
  UseFormSetValue,
  UseFormWatch,
} from "react-hook-form";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
// ─── Types ────────────────────────────────────────────────────────────────────

interface CreateDraftOrderModalProps {
  open: boolean;
  onClose: () => void;
}

type Step = 1 | 2 | 3;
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

// ─── Stepper ──────────────────────────────────────────────────────────────────

const STEPS = ["Client", "Réservation", "Acompte"] as const;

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
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold transition-colors ${
                  done
                    ? "bg-primary text-on-primary"
                    : active
                      ? "bg-primary-container text-on-primary-container ring-2 ring-primary"
                      : "bg-surface-container text-on-surface-variant"
                }`}
              >
                {done ? <CheckCircle className="w-4 h-4" /> : step}
              </div>
              <span
                className={`text-xs whitespace-nowrap ${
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
                className={`h-px flex-1 mx-2 mb-5 ${done ? "bg-primary" : "bg-outline-variant"}`}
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
  register: UseFormRegister<OrderFormValues>;
  errors: FieldErrors<OrderFormValues>;
  onNext: () => void;
}

function Step1Client({ register, errors, onNext }: Step1Props) {
  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-on-surface flex items-center gap-2">
          <User className="w-4 h-4" />
          Informations client
        </h3>

        <div>
          <label className="text-xs text-on-surface-variant mb-1 block">
            Nom complet *
          </label>
          <input
            {...register("customerName")}
            placeholder="Ahmed Ben Ali"
            className="input-field w-full"
          />
          {errors.customerName && (
            <p className="text-error text-xs mt-1">
              {errors.customerName.message}
            </p>
          )}
        </div>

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
              <p className="text-error text-xs mt-1">
                {errors.customerPhone.message}
              </p>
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
              <p className="text-error text-xs mt-1">
                {errors.customerEmail.message}
              </p>
            )}
          </div>
        </div>
      </div>

      <NavButtons onNext={onNext} />
    </div>
  );
}

// ─── Step 2 : Livraison + Source + Notes ──────────────────────────────────────

interface Step2Props {
  register: UseFormRegister<OrderFormValues>;
  errors: FieldErrors<OrderFormValues>;
  watch: UseFormWatch<OrderFormValues>;
  setValue: UseFormSetValue<OrderFormValues>;
  onBack: () => void;
  onSubmit: () => void;
  isPending: boolean;
}

function Step2Delivery({
  register,
  errors,
  watch,
  setValue,
  onBack,
  onSubmit,
  isPending,
}: Step2Props) {
  const deliveryType = watch("deliveryType");
  const orderSource = watch("orderSource");
  const { data: zones, isLoading: zonesLoading } = useDeliveryZones();

  // Reset zone when switching to MAGASIN
  useEffect(() => {
    if (deliveryType === "MAGASIN") {
      setValue("deliveryZone", "", { shouldValidate: false });
    }
  }, [deliveryType, setValue]);

  const zoneReg = register("deliveryZone");

  return (
    <div className="space-y-5">
      {/* Livraison */}
      <div className="space-y-3">
        <Field index={0}>
          <h3 className="text-sm font-semibold text-on-surface flex items-center gap-2">
            <MapPin className="w-4 h-4" />
            Livraison
          </h3>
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

        <Field index={1}>
          <div>
            <label className="text-xs text-on-surface-variant mb-1 block">
              Date *
            </label>
            <Flatpickr
              options={{
                locale: French,
                dateFormat: "d/m/Y",
                minDate: "today",
              }}
              onChange={(dates) => {
                if (dates[0]) {
                  setValue("deliveryDate", formatDate(dates[0], "dd/MM/yyyy"));
                }
              }}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg 
                                   focus:ring-2 focus:ring-[#277475] focus:border-transparent 
                                   transition-all duration-300 group-hover:border-gray-400"
              placeholder="Choisir une date"
            />
            {errors.deliveryDate && (
              <p className="mt-1 text-xs text-red-600 animate-fade-in">
                {errors.deliveryDate.message}
              </p>
            )}
          </div>
        </Field>

        <Field index={2}>
          {deliveryType === "LIVRAISON" && (
            <div>
              <label className="text-xs text-on-surface-variant mb-1 block">
                Zone de livraison *
              </label>
              <select
                {...zoneReg}
                disabled={zonesLoading}
                className="input-field w-full"
              >
                <option value="">
                  {zonesLoading ? "Chargement..." : "Sélectionner une zone"}
                </option>
                {zones?.map(
                  (zone: { id: string; name: string; price: number }) => (
                    <option key={zone.id} value={zone.name}>
                      {zone.name}
                      {zone.price > 0
                        ? ` — ${formatPrice(zone.price)}`
                        : " — Gratuit"}
                    </option>
                  ),
                )}
              </select>
              {errors.deliveryZone && (
                <p className="mt-1 text-xs text-red-600 animate-fade-in ">
                  {errors.deliveryZone.message}
                </p>
              )}
            </div>
          )}
        </Field>

        <Field index={3}>
          <div>
            <label className="text-xs text-on-surface-variant mb-1 block">
              Notes livraison{" "}
              <span className="text-on-surface-variant">(optionnel)</span>
            </label>
            <input
              {...register("deliveryNotes")}
              placeholder="Ex: Appeler avant de livrer"
              className="input-field w-full"
            />
          </div>
        </Field>
      </div>

      {/* Origine */}
      <Field index={4}>
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-on-surface flex items-center gap-2">
            <Phone className="w-4 h-4" />
            Origine de la commande
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {ORDER_SOURCES.map((src) => (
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
                {src === ORDER_SOURCES[0] && (
                  <Phone className="w-4 h-4 text-primary" />
                )}
                {src === ORDER_SOURCES[1] && (
                  <Store className="w-4 h-4 text-primary" />
                )}
                {src === ORDER_SOURCES[2] && (
                  <Facebook className="w-4 h-4 text-primary" />
                )}
                {src === ORDER_SOURCES[3] && (
                  <Instagram className="w-4 h-4 text-primary" />
                )}
                <span className="text-sm">
                  {src === ORDER_SOURCES[0] && "Téléphone"}
                  {src === ORDER_SOURCES[1] && "En boutique"}
                  {src === ORDER_SOURCES[2] && "Facebook"}
                  {src === ORDER_SOURCES[3] && "Instagram"}
                </span>
              </label>
            ))}
          </div>
          {errors.orderSource && (
            <p className="text-error text-xs">{errors.orderSource.message}</p>
          )}
        </div>
      </Field>

      {/* Notes internes */}
      <Field index={5}>
        <div>
          <label className="text-xs text-on-surface-variant mb-1 block">
            Notes internes{" "}
            <span className="text-on-surface-variant">(optionnel)</span>
          </label>
          <textarea
            {...register("notes")}
            rows={2}
            placeholder="Ex: Client rappellera dans 3 jours pour choisir son bouquet"
            className="input-field w-full resize-none"
          />
        </div>
      </Field>

      <Field index={6}>
        <NavButtons
          onBack={onBack}
          onSubmit={onSubmit}
          isLastStep
          isPending={isPending}
          submitLabel="Créer la réservation"
        />
      </Field>
    </div>
  );
}

// ─── Step 3 : Acompte ─────────────────────────────────────────────────────────

interface Step3Props {
  orderId: string;
  onSkip: () => void;
  onSuccess: () => void;
}

function Step3Deposit({ orderId, onSkip, onSuccess }: Step3Props) {
  const { mutate: recordDeposit, isPending } = useRecordDeposit(orderId);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<DepositFormValues>({
    resolver: zodResolver(depositSchema),
    defaultValues: { amount: 0, notes: "" },
  });

  function onSubmit(values: DepositFormValues) {
    recordDeposit(values, {
      onSuccess,
      onError: () =>
        toast.error("Erreur lors de l'enregistrement de l'acompte"),
    });
  }

  return (
    <div className="space-y-5">
      <Field index={0}>
        <div className="px-4 py-3 bg-primary/5 border border-primary/20 rounded-lg flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-primary shrink-0" />
          <p className="text-sm text-primary font-medium">
            Réservation créée avec succès
          </p>
        </div>
      </Field>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-on-surface">
          Acompte{" "}
          <span className="text-on-surface-variant font-normal">
            (optionnel)
          </span>
        </h3>
        <p className="text-xs text-on-surface-variant">
          Si le client laisse un acompte en espèces, saisissez le montant
          ci-dessous.
        </p>

        <Field index={1}>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
            <div>
              <label className="text-xs text-on-surface-variant mb-1 block">
                Montant (TND)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                placeholder="0.00"
                {...register("amount", { valueAsNumber: true })}
                className="input-field w-full"
              />
              {errors.amount && (
                <p className="text-error text-xs mt-1">
                  {errors.amount.message}
                </p>
              )}
            </div>

            <div>
              <label className="text-xs text-on-surface-variant mb-1 block">
                Notes{" "}
                <span className="text-on-surface-variant">(optionnel)</span>
              </label>
              <input
                {...register("notes")}
                placeholder="Ex: Acompte reçu en espèces"
                className="input-field w-full"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                disabled={isPending}
                className="btn-primary flex-1 flex items-center justify-center gap-2 cursor-pointer"
              >
                {isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                {isPending ? "Enregistrement..." : "Enregistrer l'acompte"}
              </button>
              <button
                type="button"
                onClick={onSkip}
                className="btn-secondary flex-1 cursor-pointer"
              >
                Pas d'acompte
              </button>
            </div>
          </form>
        </Field>
      </div>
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

export function CreateDraftOrderModal({
  open,
  onClose,
}: CreateDraftOrderModalProps) {
  useExtraKeyframes();

  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [direction, setDirection] = useState<Direction>("forward");
  const [stepKey, setStepKey] = useState(0);
  const [isClosing, setIsClosing] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const { mutateAsync: createDraftAsync, isPending } = useCreateDraftOrder();

  const form = useForm<OrderFormValues>({
    resolver: zodResolver(orderSchema),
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

  const stepFields: Record<number, (keyof OrderFormValues)[]> = {
    1: ["customerName", "customerPhone"],
    2: ["deliveryType", "deliveryDate", "orderSource", "deliveryZone"],
  };

  async function goNext() {
    const fields = stepFields[step];
    const isValid = await form.trigger(fields);
    if (!isValid) return;
    setDirection("forward");
    setStepKey((k) => k + 1);
    setStep((prev) => (prev + 1) as Step);
  }

  function goBack() {
    setDirection("forward");
    setStepKey((k) => k + 1);
    setStep((s) => (s - 1) as Step);
    setServerError(null);
  }

  function triggerClose() {
    setIsClosing(true);
    setTimeout(() => {
      setIsClosing(false);
      handleClose();
    }, 160);
  }

  // ── Submit ─────────────────────────────────────────────────────────────────

  async function handleSubmit() {
    const fields = stepFields[step];
    const isValid = await form.trigger(fields);
    if (!isValid) return;
    const values = form.getValues();

    try {
      const [day, month, year] = values.deliveryDate.split("/");
      const isoDate = `${year}-${month}-${day}`;

      const order = await createDraftAsync({
        customerName: values.customerName,
        customerEmail: values.customerEmail || undefined,
        customerPhone: values.customerPhone,
        deliveryType: values.deliveryType,
        deliveryDate: isoDate,
        deliveryTime: values.deliveryTime || undefined,
        deliveryZone: values.deliveryZone || undefined,
        deliveryAddress: values.deliveryAddress || undefined,
        deliveryNotes: values.deliveryNotes || undefined,
        orderSource: values.orderSource,
        notes: values.notes || undefined,
      });
      toast.success(`Réservation ${order.orderNumber} créée`);
      setCreatedOrderId(order.id);
      setStep(3);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Une erreur est survenue";
      setServerError(message);
    }
  }

  // ── Close & reset ──────────────────────────────────────────────────────────

  function handleClose() {
    form.reset();
    setStep(1);
    setStepKey(0);
    setDirection("forward");
    setCreatedOrderId(null);
    setServerError(null);
    onClose();
  }

  function handleSuccess() {
    handleClose();
    toast.error("Commande reservée");
    if (createdOrderId) router.push(`/orders/${createdOrderId}`);
  }

  const titles: Record<Step, string> = {
    1: "Informations client",
    2: "Livraison & détails",
    3: "Acompte",
  };

  if (!open && !isClosing) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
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
            <Calendar className="w-4 h-4 text-primary" />
            <div>
              <h2 className="text-sm font-semibold text-on-surface">
                Nouvelle réservation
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
              <Step1Client
                register={form.register}
                errors={form.formState.errors}
                onNext={goNext}
              />
            )}

            {step === 2 && (
              <>
                <Step2Delivery
                  register={form.register}
                  errors={form.formState.errors}
                  watch={form.watch}
                  setValue={form.setValue}
                  onBack={goBack}
                  onSubmit={handleSubmit}
                  isPending={isPending}
                />
                {serverError && (
                  <p className="text-error text-xs text-center mt-3">
                    {serverError}
                  </p>
                )}
              </>
            )}

            {step === 3 && createdOrderId && (
              <Step3Deposit
                orderId={createdOrderId}
                onSkip={handleSuccess}
                onSuccess={handleSuccess}
              />
            )}
          </StepWrapper>
        </div>
      </div>
    </div>
  );
}
