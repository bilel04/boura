"use client";

import { FieldError } from "@/components/shared/FieldError";

import { Stepper } from "@/components/shared/Stepper";

import { ShopSelect } from "@/components/shared/ShopSelect";
import { useCashShop } from "@/hooks/useCashShop";
import type { Shop } from "@/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DELIVERY_TYPES,
  ORDER_SOURCES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
} from "@/lib/enums";
import type { PaymentMethod, PaymentStatus } from "@/lib/enums";
import { ApiError } from "@/lib/api/axios";
import { clearPendingEntry, isUncertain, setPendingEntry, useKeptEntry, useResumeSignal } from "@/lib/pending-entry";
import { Notice } from "@/components/shared/Notice";
import { DISCOUNT_BEYOND_ITEMS, discountCents } from "@/lib/discount";
import { formatDate, formatInstantHour, formatPrice } from "@/lib/format";
import { useDeliveryZones } from "@/queries/delivery-zones";
import { useCreateWalkInOrder } from "@/queries/order-creation";
import { walkInItemsSchema, walkInOrderSchema } from "@/schemas/order.schema";
import type {
  WalkInItemsFormValues,
  WalkInOrderFormValues,
} from "@/schemas/order.schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { addDays } from "date-fns";
import { ChevronLeft, Search, WifiOff, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent, ReactNode, RefObject } from "react";
import { useForm, type UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import { PAYMENT_METHOD_LABELS } from "./order-payments.helpers";
import { OrderChoice } from "./OrderChoice";
import { GiftFields, orderExtras, type GiftValues } from "./GiftFields";
import { SlotPicker } from "./SlotPicker";
import { Step3Items } from "./Step3Items";

const steps = ["Client et origine", "Livraison", "Articles", "Paiement"];
const sourceLabels = {
  PHONE: "Téléphone",
  MAGASIN: "En magasin",
  FACEBOOK: "Facebook",
  INSTAGRAM: "Instagram",
};
const deliveryLabels = {
  LIVRAISON: "Livraison",
  MAGASIN: "Retrait en magasin",
};
const statusLabels = { PENDING: "Non payé", PARTIAL: "Partiel", PAID: "Payé" };
const paymentStatusOptions = [...PAYMENT_STATUSES].reverse();
const dateChoices = [
  { value: "today", label: "Aujourd’hui" },
  { value: "tomorrow", label: "Demain" },
  { value: "custom", label: "Autre date" },
] as const;
const inputClass =
  "min-h-11 w-full rounded-lg border border-input bg-card px-3 py-2";

function Field({
  label,
  error,
  errorId,
  children,
}: {
  label: string;
  error?: string;
  errorId?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1.5 font-medium">
      <label className="grid gap-1.5">
        {label}
        {children}
      </label>
      {error && (
        <FieldError id={errorId}>
          {error}
        </FieldError>
      )}
    </div>
  );
}

interface ModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly triggerRef: RefObject<HTMLButtonElement | null>;
}

export function CreateWalkInOrderModal({ open, ...props }: ModalProps) {
  // Une vente restée sans réponse garde sa saisie, fenêtre fermée
  const kept = useKeptEntry("sale");
  return open || kept ? <WalkInOrder shown={open} {...props} /> : null;
}

function WalkInOrder({ shown, onClose, triggerRef }: Omit<ModalProps, "open"> & { readonly shown: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [dateChoice, setDateChoice] =
    useState<(typeof dateChoices)[number]["value"]>("today");
  const formId = useId();
  const previousStep = useRef(step);
  const stepTitle = useRef<HTMLHeadingElement>(null);
  const formBody = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (previousStep.current === step) return;
    previousStep.current = step;
    formBody.current?.scrollTo(0, 0);
    stepTitle.current?.focus({ preventScroll: true });
  }, [step]);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("PENDING");
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [partialPayment, setPartialPayment] = useState("");
  const [discount, setDiscount] = useState("");
  const [discountUnit, setDiscountUnit] = useState("TND");
  const [discountNotes, setDiscountNotes] = useState("");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [error, setError] = useState("");
  const [verifySale, setVerifySale] = useState(false);
  const submitting = useRef(false);
  // Une saisie, un identifiant : la renvoyer ne crée pas une seconde vente
  const [clientRequestId] = useState(() => crypto.randomUUID());
  const [sentAt, setSentAt] = useState(0);
  const [overbook, setOverbook] = useState(false);
  // Sans choix : la boutique de la zone, sinon Midoun
  const [picked, setPicked] = useState<{ place: string; shop: Shop }>();
  const [cashShop, setCashShop] = useCashShop();
  const { mutateAsync, isPending } = useCreateWalkInOrder();
  const zones = useDeliveryZones();
  const today = formatDate(new Date(), "yyyy-MM-dd");
  const orderForm = useForm<WalkInOrderFormValues>({
    resolver: zodResolver(walkInOrderSchema),
    defaultValues: {
      customerName: "",
      customerPhone: "",
      customerEmail: "",
      orderSource: "MAGASIN",
      deliveryType: "MAGASIN",
      deliveryDate: today,
      deliveryZone: "",
      deliveryNotes: "",
      notes: "",
    },
  });
  const itemsForm = useForm<WalkInItemsFormValues>({
    resolver: zodResolver(walkInItemsSchema),
    defaultValues: { items: [] },
  });

  const order = orderForm.watch();
  const items = itemsForm.watch("items");
  const errors = orderForm.formState.errors;
  const isDelivery = order.deliveryType === "LIVRAISON";
  const zone = isDelivery
    ? zones.data?.find((zone) => zone.name === order.deliveryZone)
    : undefined;
  const place = order.deliveryType === "LIVRAISON" ? `LIVRAISON ${order.deliveryZone}` : "MAGASIN";
  const shop: Shop = picked?.place === place ? picked.shop : (zone?.shop ?? "MIDOUN");
  // Les montants de la caisse sont persistés avec deux décimales.
  const subtotal = items.reduce(
    (sum, item) => sum + Math.round(item.quantity * item.unitPrice * 100),
    0,
  );
  const delivery = Math.round((zone?.price ?? 0) * 100);
  const gross = subtotal + delivery;
  const discountAmount = discountCents(discountUnit, discount, subtotal);
  const total = Math.max(0, gross - discountAmount);
  const received =
    paymentStatus === "PAID"
      ? total
      : paymentStatus === "PARTIAL"
        ? Math.round(Number(partialPayment) * 100)
        : 0;
  const remaining = Math.max(0, total - received);
  const savedStatus = total === 0 ? "PAID" : paymentStatus;

  function selectDate(choice: (typeof dateChoices)[number]["value"]) {
    setDateChoice(choice);
    if (choice !== "custom") {
      const date = addDays(new Date(), choice === "tomorrow" ? 1 : 0);
      orderForm.setValue("deliveryDate", formatDate(date, "yyyy-MM-dd"), {
        shouldValidate: true,
        shouldDirty: true,
      });
    }
  }

  // « Reprendre la saisie », après vérification : elle redevient modifiable
  const resume = useResumeSignal("sale");
  const [resumed, setResumed] = useState(resume);
  if (resumed !== resume) {
    setResumed(resume);
    setVerifySale(false);
    setError("");
  }

  function close() {
    if (submitting.current) return;
    // Fermer une saisie reprise, c'est l'abandonner ; sans réponse, elle reste à retrouver
    if (!verifySale) clearPendingEntry("sale");
    onClose();
  }

  function check() {
    onClose();
    router.push("/orders");
  }

  function back() {
    setError("");
    setStep(step - 1);
  }

  async function advance() {
    setError("");
    const valid =
      step === 2
        ? await itemsForm.trigger()
        : await orderForm.trigger(
            step === 0
              ? [
                  "customerName",
                  "customerPhone",
                  "customerEmail",
                  "orderSource",
                ]
              : ["deliveryType", "deliveryZone", "deliveryDate", "recipientName", "recipientPhone", "cardMessage"],
            { shouldFocus: true },
          );
    if (!valid) return;
    if (step === 1 && isDelivery && !zone) {
      setError("Sélectionnez une zone de livraison disponible.");
      return;
    }
    setStep(step + 1);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || verifySale) return;
    setError("");
    if (step < 3) {
      await advance();
      return;
    }
    if (isDelivery && !zone) {
      setError("Vérifiez la zone de livraison à l’étape Livraison.");
      return;
    }
    if (discountAmount > subtotal) {
      setError(DISCOUNT_BEYOND_ITEMS);
      return;
    }
    if (paymentStatus === "PARTIAL" && (received <= 0 || received >= total)) {
      setError("Saisissez un montant supérieur à zéro et inférieur au total.");
      return;
    }

    submitting.current = true;
    const sent = Date.now();
    setSentAt(sent);
    const entry = {
      kind: "sale" as const, clientRequestId, sentAt: sent, name: order.customerName,
      phone: order.customerPhone, total: total / 100, deposit: false,
    };
    // Gardée dès l'envoi : quitter l'écran avant la réponse ne la perd pas
    setPendingEntry({ ...entry, sending: true });
    try {
      const sale = await mutateAsync({
        clientRequestId,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        customerEmail: order.customerEmail || undefined,
        orderSource: order.orderSource,
        deliveryType: order.deliveryType,
        deliveryDate: order.deliveryDate,
        deliveryZone: zone?.name,
        deliveryAddress: isDelivery ? order.deliveryAddress?.trim() || undefined : undefined,
        deliveryNotes: isDelivery
          ? order.deliveryNotes || undefined
          : undefined,
        notes: order.notes || undefined,
        shop,
        ...orderExtras(order, overbook),
        items: items.map(({ thumbnail, ...item }) => ({
          ...item,
          bouquetImage: thumbnail,
        })),
        discountAmount: discountAmount / 100,
        discountNotes: discountAmount > 0 ? discountNotes.trim() || undefined : undefined,
        paymentAmount: received / 100,
        paymentStatus: savedStatus,
        paymentMethod: received > 0 ? method : undefined,
        cashShop: received > 0 ? cashShop : undefined,
        paymentNotes:
          received > 0 ? paymentNotes.trim() || undefined : undefined,
      });
      toast.success(`Commande ${sale.orderNumber} créée`);
      clearPendingEntry("sale");
      onClose();
      router.push(`/orders/${sale.id}`);
    } catch (err) {
      // Le même envoi est déjà enregistré avec un autre contenu : à vérifier, pas à refaire
      const uncertain = isUncertain(err) || (err instanceof ApiError && err.statusCode === 409 && err.messages[0]?.includes("autre contenu"));
      setVerifySale(uncertain);
      if (uncertain) setPendingEntry(entry);
      else clearPendingEntry("sale");
      setError(uncertain ? "" : (err as ApiError).message);
    } finally {
      submitting.current = false;
    }
  }

  return (
    <Dialog
      open={shown}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        data-dialog-over-toasts
        restoreFocusTo={triggerRef}
        showCloseButton={false}
        className="flex flex-col gap-0 overflow-hidden bg-herbier-canvas p-0 max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none sm:max-h-[92dvh] sm:max-w-4xl"
      >
        <header className="shrink-0 border-b bg-card px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 sm:px-6">
          <div className="flex items-center justify-between gap-2">
            <DialogTitle className="font-heading text-xl text-primary sm:text-2xl">
              Commande sur place
            </DialogTitle>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-11 shrink-0 rounded-lg text-primary"
              aria-label="Fermer"
              onClick={close}
              disabled={isPending}
            >
              <X aria-hidden className="size-5" />
            </Button>
          </div>
          <DialogDescription className="text-xs">
            Étape {step + 1} sur 4 · {steps[step]}
          </DialogDescription>
          <progress
            aria-label="Progression de la commande"
            value={step + 1}
            max={steps.length}
            className="mt-2 block h-1.5 w-full overflow-hidden rounded-full bg-secondary-fixed accent-primary sm:hidden [&::-webkit-progress-bar]:bg-secondary-fixed [&::-webkit-progress-value]:bg-primary [&::-moz-progress-bar]:bg-primary"
          />
          <Stepper label="Étapes de la commande sur place" steps={steps} current={step} className="mt-3 hidden grid-cols-4 sm:grid" />
        </header>
        <div
          ref={formBody}
          className="min-h-0 overflow-y-auto overscroll-contain p-4 max-sm:flex-1 sm:px-6"
        >
          {verifySale && (
            <Notice tone="ochre" icon={WifiOff} role="alert" className="mb-3">
              <p className="font-semibold">La réponse n’est pas arrivée</p>
              <p>
                La vente envoyée à {formatInstantHour(new Date(sentAt).toISOString())} est peut-être déjà enregistrée.
                Vérifiez avant toute nouvelle saisie. Rien n’est effacé ici.
              </p>
            </Notice>
          )}
          <div className="grid min-w-0 gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,16rem)]">
            <section className="min-w-0 space-y-3 rounded-xl border bg-card p-4">
              <h2
                ref={stepTitle}
                tabIndex={-1}
                className="font-heading text-xl text-primary"
              >
                {steps[step]}
              </h2>
              {step === 2 ? (
                <Step3Items
                  watch={itemsForm.watch}
                  setValue={itemsForm.setValue}
                  errors={itemsForm.formState.errors}
                  onBack={back}
                  onNext={advance}
                  showNavigation={false}
                />
              ) : (
                <form
                  id={formId}
                  onSubmit={submit}
                  noValidate={step === 0}
                  className="min-w-0 space-y-4"
                >
                  <fieldset
                    disabled={isPending || verifySale}
                    className="grid gap-4"
                  >
                    <legend className="sr-only">{steps[step]}</legend>
                    {step === 0 && (
                      <>
                        <div className="grid min-w-0 gap-4 md:grid-cols-2">
                          <Field
                            label="Nom du client"
                            error={errors.customerName?.message}
                          >
                            <input
                              className={inputClass}
                              autoComplete="name"
                              {...orderForm.register("customerName")}
                            />
                          </Field>
                          <Field
                            label="Téléphone"
                            error={errors.customerPhone?.message}
                          >
                            <input
                              className={inputClass}
                              type="tel"
                              autoComplete="tel"
                              {...orderForm.register("customerPhone")}
                            />
                          </Field>
                        </div>
                        <Field
                          label="E-mail (facultatif)"
                          error={errors.customerEmail?.message}
                          errorId={`${formId}-email-error`}
                        >
                          <input
                            className={`${inputClass} aria-invalid:border-destructive`}
                            aria-invalid={Boolean(errors.customerEmail)}
                            aria-describedby={
                              errors.customerEmail
                                ? `${formId}-email-error`
                                : undefined
                            }
                            type="email"
                            autoComplete="email"
                            {...orderForm.register("customerEmail", {
                              onChange: () => {
                                if (errors.customerEmail) {
                                  void orderForm.trigger("customerEmail");
                                }
                              },
                            })}
                          />
                        </Field>
                        <fieldset className="min-w-0">
                          <legend className="mb-1.5 font-medium">
                            Origine de la commande
                          </legend>
                          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                            {ORDER_SOURCES.map((source) => (
                              <OrderChoice
                                key={source}
                                label={sourceLabels[source]}
                              >
                                <input
                                  type="radio"
                                  className="peer sr-only"
                                  value={source}
                                  {...orderForm.register("orderSource")}
                                />
                              </OrderChoice>
                            ))}
                          </div>
                        </fieldset>
                      </>
                    )}
                    {step === 1 && (
                      <>
                        <fieldset className="min-w-0">
                          <legend className="sr-only">Mode de remise</legend>
                          <div className="grid grid-cols-2 gap-2">
                            {DELIVERY_TYPES.map((type) => (
                              <OrderChoice
                                key={type}
                                label={deliveryLabels[type]}
                              >
                                <input
                                  type="radio"
                                  className="peer sr-only"
                                  value={type}
                                  {...orderForm.register("deliveryType")}
                                />
                              </OrderChoice>
                            ))}
                          </div>
                        </fieldset>
                        {isDelivery && (
                          <>
                            <fieldset
                              className="min-w-0"
                              aria-invalid={Boolean(errors.deliveryZone)}
                              aria-describedby={errors.deliveryZone ? `${formId}-zone-error` : undefined}
                            >
                              <legend className="mb-1.5 font-medium">Zone de livraison</legend>
                              {zones.isPending && <p role="status">Chargement des zones…</p>}
                              <div className="grid gap-2 sm:grid-cols-2">
                                {zones.data?.map((zone) => (
                                  <OrderChoice
                                    key={zone.id}
                                    label={`${zone.name} · ${formatPrice(zone.price).replace(" TND", "")}`}
                                  >
                                    <input
                                      type="radio"
                                      className="peer sr-only"
                                      value={zone.name}
                                      {...orderForm.register("deliveryZone", {
                                        onChange: () => {
                                          if (errors.deliveryZone) {
                                            void orderForm.trigger("deliveryZone");
                                          }
                                        },
                                      })}
                                    />
                                  </OrderChoice>
                                ))}
                              </div>
                              {errors.deliveryZone && (
                                <FieldError id={`${formId}-zone-error`} className="mt-1">
                                  {errors.deliveryZone.message}
                                </FieldError>
                              )}
                            </fieldset>
                            {zones.isError && (
                              <Button
                                type="button"
                                variant="outline"
                                className="min-h-11"
                                onClick={() => zones.refetch()}
                              >
                                Recharger les zones
                              </Button>
                            )}
                            <Field label="Adresse (facultatif)">
                              <input
                                className={inputClass}
                                autoComplete="street-address"
                                {...orderForm.register("deliveryAddress")}
                              />
                            </Field>
                            <Field label="Notes de livraison (facultatif)">
                              <input
                                className={inputClass}
                                {...orderForm.register("deliveryNotes")}
                              />
                            </Field>
                          </>
                        )}
                        <fieldset className="min-w-0">
                          <legend className="mb-1.5 font-medium">Date</legend>
                          <div className="grid grid-cols-3 gap-2">
                            {dateChoices.map(({ value, label }) => (
                              <OrderChoice
                                key={value}
                                label={label}
                              >
                                <input
                                  type="radio"
                                  name={`${formId}-delivery-date-choice`}
                                  className="peer sr-only"
                                  checked={dateChoice === value}
                                  onChange={() => selectDate(value)}
                                />
                              </OrderChoice>
                            ))}
                          </div>
                        </fieldset>
                        <Field
                          label="Date prévue"
                          error={errors.deliveryDate?.message}
                        >
                          <input
                            className={inputClass}
                            type="date"
                            required
                            min={today}
                            {...orderForm.register("deliveryDate", {
                              onChange: () => setDateChoice("custom"),
                            })}
                          />
                        </Field>
                        <SlotPicker
                          shop={shop}
                          onShop={(next) => setPicked({ place, shop: next })}
                          date={orderForm.watch("deliveryDate")}
                          type={order.deliveryType}
                          value={orderForm.watch("slotId") ?? ""}
                          overbook={overbook}
                          onChange={(slotId) => orderForm.setValue("slotId", slotId)}
                          onOverbook={setOverbook}
                        />
                        <GiftFields form={orderForm as unknown as UseFormReturn<GiftValues>} />
                        <Field label="Notes internes (facultatif)">
                          <textarea
                            className={inputClass}
                            {...orderForm.register("notes")}
                          />
                        </Field>
                      </>
                    )}
                    {step === 3 && (
                      <>
                        <fieldset className="grid min-w-0 grid-cols-3 gap-2">
                          <legend className="sr-only">
                            Statut du paiement
                          </legend>
                          {paymentStatusOptions.map((status) => (
                            <OrderChoice
                              key={status}
                              label={statusLabels[status]}
                            >
                              <input
                                type="radio"
                                name={`${formId}-payment-status`}
                                className="peer sr-only"
                                checked={paymentStatus === status}
                                onChange={() => setPaymentStatus(status)}
                              />
                            </OrderChoice>
                          ))}
                        </fieldset>
                        {paymentStatus !== "PENDING" && (
                          <>
                            <div
                              className={`grid gap-4 ${paymentStatus === "PARTIAL" ? "md:grid-cols-2" : ""}`}
                            >
                              {paymentStatus === "PARTIAL" && (
                                <Field label="Montant reçu (TND)">
                                  <input
                                    className={inputClass}
                                    type="number"
                                    required
                                    min="0.01"
                                    step="0.01"
                                    value={partialPayment}
                                    onChange={(event) =>
                                      setPartialPayment(event.target.value)
                                    }
                                  />
                                </Field>
                              )}
                              <ShopSelect label="Caisse qui encaisse" value={cashShop} onChange={setCashShop} />
                              <fieldset className="min-w-0 md:col-span-full">
                                <legend className="mb-1.5 font-medium">Moyen de paiement</legend>
                                <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                                  {PAYMENT_METHODS.map((option) => (
                                    <OrderChoice key={option} label={PAYMENT_METHOD_LABELS[option]}>
                                      <input
                                        type="radio"
                                        name={`${formId}-payment-method`}
                                        className="peer sr-only"
                                        checked={method === option}
                                        onChange={() => setMethod(option)}
                                      />
                                    </OrderChoice>
                                  ))}
                                </div>
                              </fieldset>
                            </div>
                            <Field label="Notes de paiement (facultatif)">
                              <input
                                className={inputClass}
                                value={paymentNotes}
                                onChange={(event) =>
                                  setPaymentNotes(event.target.value)
                                }
                              />
                            </Field>
                          </>
                        )}
                        <fieldset className="grid min-w-0 grid-cols-[7rem_minmax(0,1fr)] items-end gap-2">
                          <legend className="mb-1.5 font-medium">
                            Remise sur les articles (facultatif)
                          </legend>
                          <fieldset className="grid min-w-0 grid-cols-2 gap-2">
                            <legend className="sr-only">
                              Unité de la remise
                            </legend>
                            {["TND", "%"].map((unit) => (
                              <OrderChoice
                                key={unit}
                                label={unit}
                              >
                                <input
                                  type="radio"
                                  name={`${formId}-discount-unit`}
                                  className="peer sr-only"
                                  checked={discountUnit === unit}
                                  onChange={() => {
                                    setDiscountUnit(unit);
                                    setDiscount("");
                                  }}
                                />
                              </OrderChoice>
                            ))}
                          </fieldset>
                          <Field label="Valeur de la remise">
                            <input
                              className={inputClass}
                              type="number"
                              min="0"
                              step="0.01"
                              max={discountUnit === "%" ? 100 : undefined}
                              value={discount}
                              onChange={(event) =>
                                setDiscount(event.target.value)
                              }
                            />
                          </Field>
                        </fieldset>
                        {discountAmount > 0 && (
                          <Field label="Motif de la remise (facultatif)">
                            <input
                              className={inputClass}
                              maxLength={500}
                              value={discountNotes}
                              onChange={(event) => setDiscountNotes(event.target.value)}
                            />
                          </Field>
                        )}
                        <dl
                          aria-label="Montants du paiement"
                          className="space-y-1.5 rounded-xl border bg-herbier-canvas p-3 text-sm tabular-nums"
                        >
                          <div className="flex justify-between gap-2">
                            <dt>Sous-total</dt>
                            <dd>{formatPrice(subtotal / 100)}</dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt>Remise sur les articles</dt>
                            <dd>
                              {discountAmount > 0 ? "−" : ""}
                              {formatPrice(discountAmount / 100)}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt>Livraison</dt>
                            <dd>{formatPrice(delivery / 100)}</dd>
                          </div>
                          <div className="flex justify-between gap-2 border-t pt-2 font-heading text-base font-semibold text-primary">
                            <dt>Total</dt>
                            <dd>{formatPrice(total / 100)}</dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt>À encaisser</dt>
                            <dd>{formatPrice(received / 100)}</dd>
                          </div>
                          <div className="flex justify-between gap-2 font-semibold">
                            <dt>Reste à payer</dt>
                            <dd>{formatPrice(remaining / 100)}</dd>
                          </div>
                        </dl>
                      </>
                    )}
                  </fieldset>
                  {error && (
                    <FieldError>
                      {error}
                    </FieldError>
                  )}
                </form>
              )}
            </section>
            <aside
              className={`h-fit min-w-0 space-y-3 rounded-xl border bg-[color-mix(in_srgb,var(--secondary-container)_42%,var(--card))] p-4 text-sm ${step === 3 ? "hidden md:block" : ""}`}
            >
              <h3 className="font-heading text-lg text-primary">
                Récapitulatif
              </h3>
              {order.customerName && (
                <p className="break-words">
                  {order.customerName} · {order.customerPhone}
                </p>
              )}
              <p className="text-muted-foreground">
                {deliveryLabels[order.deliveryType]}
                {zone && ` · ${zone.name}`}
                {step === 1 && zone && ` · ${formatPrice(delivery / 100)}`}
              </p>
              {items.length > 0 && (
                <>
                  <ul className="space-y-1">
                    {items.map((item, index) => (
                      <li
                        key={item.bouquetId ?? index}
                        className="flex justify-between gap-2"
                      >
                        <span className="min-w-0 break-words">
                          {item.quantity} × {item.bouquetName}
                        </span>
                        <span className="shrink-0">
                          {formatPrice(
                            Math.round(item.unitPrice * item.quantity * 100) /
                              100,
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <dl className="space-y-1 border-t pt-3 tabular-nums">
                    <div className="flex justify-between gap-2">
                      <dt>Sous-total</dt>
                      <dd>{formatPrice(subtotal / 100)}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt>Livraison</dt>
                      <dd>{formatPrice(delivery / 100)}</dd>
                    </div>
                    {discountAmount > 0 && (
                      <div className="flex justify-between gap-2">
                        <dt>Remise sur les articles</dt>
                        <dd>−{formatPrice(discountAmount / 100)}</dd>
                      </div>
                    )}
                    <div className="flex justify-between gap-2 font-semibold">
                      <dt>Total</dt>
                      <dd>{formatPrice(total / 100)}</dd>
                    </div>
                  </dl>
                </>
              )}
            </aside>
          </div>
        </div>
        <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
          {verifySale && (
            <Button type="button" className="min-h-11 flex-1 rounded-full" onClick={check}>
              <Search aria-hidden className="size-4" /> Vérifier dans les commandes
            </Button>
          )}
          {!verifySale && <Button
            type="button"
            variant="neutral"
            className="mr-auto min-h-11 rounded-full"
            disabled={isPending}
            onClick={step === 0 ? close : back}
          >
            <ChevronLeft aria-hidden className="size-4" />
            {step === 0
                ? "Annuler"
                : "Retour"}
          </Button>}
          {!verifySale &&
            (step === 2 ? (
              <Button
                key="items-next"
                type="button"
                className="min-h-11 flex-1 rounded-full sm:flex-none"
                onClick={(event) => {
                  event.preventDefault();
                  void advance();
                }}
              >
                Continuer
              </Button>
            ) : (
              <Button
                key={step}
                type="submit"
                form={formId}
                className="min-h-11 flex-1 rounded-full sm:flex-none"
                disabled={isPending}
              >
                {isPending
                  ? "Création en cours…"
                  : step === 3
                    ? "Créer la commande"
                    : "Continuer"}
              </Button>
            ))}
        </footer>
      </DialogContent>
    </Dialog>
  );
}
