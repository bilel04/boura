"use client";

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
import { DELIVERY_TYPES, ORDER_SOURCES, PAYMENT_METHODS } from "@/lib/enums";
import type { PaymentMethod } from "@/lib/enums";
import { ApiError } from "@/lib/api/axios";
import { formatDate, formatPrice } from "@/lib/format";
import { useDeliveryZones } from "@/queries/delivery-zones";
import {
  useCreateDraftOrder,
  useReservationDeposit,
} from "@/queries/order-creation";
import {
  depositSchema,
  orderSchema,
  type OrderFormValues,
} from "@/schemas/order.schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { addDays } from "date-fns";
import { Check, ChevronLeft, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent, ReactNode, RefObject } from "react";
import { useForm, type UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import { PAYMENT_METHOD_LABELS } from "./order-payments.helpers";
import { OrderChoice } from "./OrderChoice";
import { GiftFields, orderExtras, type GiftValues } from "./GiftFields";
import { SlotPicker } from "./SlotPicker";

const steps = ["Client et origine", "Date et livraison", "Acompte"];
const sources = {
  PHONE: "Téléphone",
  MAGASIN: "En boutique",
  FACEBOOK: "Facebook",
  INSTAGRAM: "Instagram",
};
const deliveryLabels = {
  LIVRAISON: "Livraison",
  MAGASIN: "Retrait en magasin",
};
const dateChoices = [
  { value: "today", label: "Aujourd’hui" },
  { value: "tomorrow", label: "Demain" },
  { value: "custom", label: "Autre date" },
] as const;
const input =
  "min-h-11 w-full rounded-lg border border-herbier-field bg-background px-3 py-2 text-foreground";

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
    <div className="grid gap-1.5 text-sm font-medium">
      <label className="grid gap-1.5">
        {label}
        {children}
      </label>
      {error && (
        <span id={errorId} role="alert" className="text-destructive">
          {error}
        </span>
      )}
    </div>
  );
}

interface ModalProps {
  open: boolean;
  onClose: () => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
}

export function CreateDraftOrderModal({ open, ...props }: ModalProps) {
  return open ? <Reservation {...props} /> : null;
}

function Reservation({ onClose, triggerRef }: Omit<ModalProps, "open">) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [dateChoice, setDateChoice] =
    useState<(typeof dateChoices)[number]["value"] | null>(null);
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
  const [withDeposit, setWithDeposit] = useState(false);
  const [overbook, setOverbook] = useState(false);
  // Sans choix : la boutique de la zone, sinon Midoun
  const [picked, setPicked] = useState<{ place: string; shop: Shop }>();
  const [cashShop, setCashShop] = useCashShop();
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [amount, setAmount] = useState("");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [error, setError] = useState("");
  const [createdId, setCreatedId] = useState("");
  const [verifyReservation, setVerifyReservation] = useState(false);
  const needsReview = Boolean(createdId) || verifyReservation;
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const draft = useCreateDraftOrder();
  const deposit = useReservationDeposit();
  const zones = useDeliveryZones();
  const form = useForm<OrderFormValues>({
    resolver: zodResolver(orderSchema),
    defaultValues: {
      customerName: "",
      customerPhone: "",
      customerEmail: "",
      orderSource: "PHONE",
      deliveryType: "LIVRAISON",
      deliveryDate: "",
      deliveryZone: "",
      deliveryNotes: "",
      notes: "",
    },
  });
  const values = form.watch();
  const errors = form.formState.errors;
  const pickup = values.deliveryType === "MAGASIN";
  const today = formatDate(new Date(), "yyyy-MM-dd");
  const selectedZone = pickup
    ? undefined
    : zones.data?.find((zone) => zone.name === values.deliveryZone);
  const place = values.deliveryType === "LIVRAISON" ? `LIVRAISON ${values.deliveryZone}` : "MAGASIN";
  const zoneShop = values.deliveryType === "LIVRAISON"
    ? zones.data?.find((one) => one.name === values.deliveryZone)?.shop
    : undefined;
  const shop: Shop = picked?.place === place ? picked.shop : (zoneShop ?? "MIDOUN");

  function selectDate(choice: (typeof dateChoices)[number]["value"]) {
    setDateChoice(choice);
    if (choice === "custom") {
      form.setFocus("deliveryDate");
      return;
    }
    form.setValue(
      "deliveryDate",
      formatDate(addDays(new Date(), choice === "tomorrow" ? 1 : 0), "yyyy-MM-dd"),
      { shouldValidate: true },
    );
  }

  function finish(id: string) {
    onClose();
    router.push(`/orders/${id}`);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (locked.current || needsReview) return;
    locked.current = true;
    setBusy(true);
    setError("");
    let savedId = "";
    try {
      if (step < 2) {
        const valid = await form.trigger(
          step === 0
            ? ["customerName", "customerPhone", "customerEmail", "orderSource"]
            : ["deliveryType", "deliveryZone", "deliveryDate", "recipientName", "recipientPhone", "cardMessage"],
          { shouldFocus: true },
        );
        if (valid) setStep(step + 1);
        return;
      }
      const payment = depositSchema.safeParse({
        amount: Number(amount),
        notes: paymentNotes || undefined,
      });
      if (withDeposit && !payment.success) {
        setError(payment.error.issues[0].message);
        return;
      }
      const order = await draft.mutateAsync({
        customerName: values.customerName,
        customerPhone: values.customerPhone,
        customerEmail: values.customerEmail || undefined,
        orderSource: values.orderSource,
        deliveryDate: values.deliveryDate,
        deliveryType: values.deliveryType,
        deliveryZone: pickup ? undefined : values.deliveryZone,
        deliveryNotes: values.deliveryNotes || undefined,
        notes: values.notes || undefined,
        shop,
        ...orderExtras(values, overbook),
      });
      savedId = order.id;
      setCreatedId(order.id);
      if (withDeposit && payment.success) {
        await deposit.mutateAsync({
          orderId: order.id,
          dto: { ...payment.data, paymentMethod, shop: cashShop },
        });
      }
      toast.success(`Réservation ${order.orderNumber} créée`);
      finish(order.id);
    } catch (cause) {
      if (savedId) {
        setError("Réservation créée. Vérifiez l’acompte dans la fiche avant tout nouvel encaissement.");
      } else if (
        cause instanceof ApiError &&
        cause.statusCode >= 400 &&
        cause.statusCode < 500 &&
        cause.statusCode !== 408 &&
        cause.statusCode !== 499
      ) {
        setError(cause.message);
      } else {
        setVerifyReservation(true);
        setError("La création n’a pas pu être confirmée. Vérifiez la liste des commandes avant de ressaisir cette réservation.");
      }
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  function close() {
    if (locked.current) return;
    if (createdId) {
      finish(createdId);
      return;
    }
    onClose();
    if (verifyReservation) router.push("/orders");
  }

  function goBack() {
    if (locked.current || needsReview) return;
    setError("");
    setStep((current) => Math.max(0, current - 1));
  }

  return (
    <Dialog
      open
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
              Nouvelle réservation
            </DialogTitle>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-11 shrink-0 rounded-lg text-primary"
              aria-label="Fermer"
              disabled={busy}
              onClick={close}
            >
              <X aria-hidden className="size-5" />
            </Button>
          </div>
          <DialogDescription className="text-xs">
            Étape {step + 1} sur 3 · {steps[step]}
          </DialogDescription>
          <progress
            aria-label="Progression de la réservation"
            value={step + 1}
            max={steps.length}
            className="mt-2 block h-1.5 w-full overflow-hidden rounded-full bg-secondary-fixed accent-primary sm:hidden [&::-webkit-progress-bar]:bg-secondary-fixed [&::-webkit-progress-value]:bg-primary [&::-moz-progress-bar]:bg-primary"
          />
          <ol
            aria-label="Étapes de la réservation"
            className="mt-3 hidden grid-cols-3 gap-3 sm:grid"
          >
            {steps.map((label, index) => (
              <li
                key={label}
                aria-current={step === index ? "step" : undefined}
                className={`flex items-center gap-2 rounded-lg border-t-2 pt-2 text-sm ${index <= step ? "border-primary font-semibold text-primary" : "border-border text-muted-foreground"}`}
              >
                <span
                  className={`grid size-7 shrink-0 place-items-center rounded-full border ${index < step ? "border-primary bg-primary text-primary-foreground" : index === step ? "border-primary bg-[var(--secondary-container)] text-primary" : "bg-card"}`}
                >
                  {index < step ? (
                    <Check aria-hidden className="size-4" />
                  ) : (
                    index + 1
                  )}
                </span>
                {label}
              </li>
            ))}
          </ol>
        </header>
        <form
          onSubmit={submit}
          noValidate={step === 0}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div
            ref={formBody}
            className="min-h-0 overflow-y-auto overscroll-contain p-4 max-sm:flex-1 sm:px-6"
          >
            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,15rem)]">
              <section className="min-w-0 space-y-3 rounded-xl border bg-card p-4">
                <h2
                  ref={stepTitle}
                  tabIndex={-1}
                  className="font-heading text-xl text-primary"
                >
                  {step === 2 ? "Acompte (facultatif)" : steps[step]}
                </h2>
                <fieldset
                  disabled={busy || needsReview}
                  className="grid gap-4"
                >
                  <legend className="sr-only">{steps[step]}</legend>
                  {step === 0 && (
                    <>
                      <Field
                        label="Nom complet"
                        error={errors.customerName?.message}
                      >
                        <input
                          className={input}
                          autoComplete="name"
                          {...form.register("customerName")}
                        />
                      </Field>
                      <Field
                        label="Téléphone"
                        error={errors.customerPhone?.message}
                      >
                        <input
                          className={input}
                          type="tel"
                          autoComplete="tel"
                          {...form.register("customerPhone")}
                        />
                      </Field>
                      <Field
                        label="E-mail (facultatif)"
                        error={errors.customerEmail?.message}
                        errorId={`${formId}-email-error`}
                      >
                        <input
                          className={`${input} aria-invalid:border-destructive`}
                          aria-invalid={Boolean(errors.customerEmail)}
                          aria-describedby={
                            errors.customerEmail
                              ? `${formId}-email-error`
                              : undefined
                          }
                          type="email"
                          autoComplete="email"
                          {...form.register("customerEmail", {
                            onChange: () => {
                              if (errors.customerEmail) {
                                void form.trigger("customerEmail");
                              }
                            },
                          })}
                        />
                      </Field>
                      <fieldset className="min-w-0">
                        <legend className="mb-1.5 font-medium">
                          Origine de la commande
                        </legend>
                        <div className="grid grid-cols-2 gap-1 rounded-xl bg-secondary-fixed p-1 lg:grid-cols-4">
                          {ORDER_SOURCES.map((source) => (
                            <OrderChoice
                              key={source}
                              label={sources[source]}
                              selected={values.orderSource === source}
                            >
                              <input
                                type="radio"
                                className="peer sr-only"
                                value={source}
                                {...form.register("orderSource")}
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
                        <div className="grid grid-cols-2 gap-1 rounded-xl bg-secondary-fixed p-1">
                          {DELIVERY_TYPES.map((type) => (
                            <OrderChoice
                              key={type}
                              label={deliveryLabels[type]}
                              selected={values.deliveryType === type}
                            >
                              <input
                                type="radio"
                                className="peer sr-only"
                                value={type}
                                {...form.register("deliveryType")}
                              />
                            </OrderChoice>
                          ))}
                        </div>
                      </fieldset>
                      {pickup ? (
                        <p>Retrait en magasin sans frais de livraison.</p>
                      ) : (
                        <Field
                          label="Zone de livraison"
                          error={errors.deliveryZone?.message}
                          errorId={`${formId}-zone-error`}
                        >
                          <select
                            className={`${input} aria-invalid:border-destructive`}
                            aria-invalid={Boolean(errors.deliveryZone)}
                            aria-describedby={
                              errors.deliveryZone
                                ? `${formId}-zone-error`
                                : undefined
                            }
                            {...form.register("deliveryZone")}
                          >
                            <option value="">Sélectionner une zone</option>
                            {zones.data?.map((zone) => (
                              <option key={zone.id} value={zone.name}>
                                {zone.name} · {formatPrice(zone.price)}
                              </option>
                            ))}
                          </select>
                        </Field>
                      )}
                      {!pickup && zones.isError && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => zones.refetch()}
                        >
                          Recharger les zones
                        </Button>
                      )}
                      <fieldset className="min-w-0">
                        <legend className="mb-1.5 font-medium">Date</legend>
                        <div className="grid grid-cols-3 gap-1 rounded-xl bg-secondary-fixed p-1">
                          {dateChoices.map(({ value, label }) => (
                            <OrderChoice
                              key={value}
                              label={label}
                              selected={dateChoice === value}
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
                          className={input}
                          type="date"
                          required
                          min={today}
                          {...form.register("deliveryDate", {
                            onChange: () => setDateChoice("custom"),
                          })}
                        />
                      </Field>
                      <SlotPicker
                        shop={shop}
                        onShop={(next) => setPicked({ place, shop: next })}
                        date={form.watch("deliveryDate")}
                        type={values.deliveryType}
                        value={form.watch("slotId") ?? ""}
                        overbook={overbook}
                        onChange={(slotId) => form.setValue("slotId", slotId)}
                        onOverbook={setOverbook}
                      />
                      <GiftFields form={form as unknown as UseFormReturn<GiftValues>} />
                      <Field label="Notes de livraison (facultatif)">
                        <input
                          className={input}
                          {...form.register("deliveryNotes")}
                        />
                      </Field>
                      <Field label="Notes internes (facultatif)">
                        <textarea
                          className={input}
                          {...form.register("notes")}
                        />
                      </Field>
                    </>
                  )}
                  {step === 2 && (
                    <>
                      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-2 font-medium">
                        Enregistrer un acompte
                        <input
                          type="checkbox"
                          className="peer sr-only"
                          checked={withDeposit}
                          onChange={(e) => setWithDeposit(e.target.checked)}
                        />
                        <span
                          aria-hidden
                          className="relative h-6 w-11 shrink-0 rounded-full bg-muted-foreground/60 after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:content-[''] peer-checked:bg-primary peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring"
                        />
                      </label>
                      {withDeposit && (
                        <>
                          <Field label="Montant (TND)">
                            <input
                              type="number"
                              required
                              min="0.010"
                              step="0.010"
                              className={input}
                              value={amount}
                              onChange={(e) => setAmount(e.target.value)}
                            />
                          </Field>
                          <fieldset className="min-w-0">
                            <legend className="mb-1.5 text-sm font-medium">
                              Moyen de paiement
                            </legend>
                            <div className="grid grid-cols-2 gap-1 rounded-xl bg-secondary-fixed p-1 lg:grid-cols-4">
                              {PAYMENT_METHODS.map((method) => (
                                <OrderChoice
                                  key={method}
                                  label={PAYMENT_METHOD_LABELS[method]}
                                  selected={paymentMethod === method}
                                >
                                  <input
                                    type="radio"
                                    name={`${formId}-deposit-method`}
                                    className="peer sr-only"
                                    checked={paymentMethod === method}
                                    onChange={() => setPaymentMethod(method)}
                                  />
                                </OrderChoice>
                              ))}
                            </div>
                          </fieldset>
                          <ShopSelect label="Caisse qui encaisse" value={cashShop} onChange={setCashShop} />
                          <Field label="Note d’encaissement (facultatif)">
                            <input
                              className={input}
                              value={paymentNotes}
                              onChange={(e) => setPaymentNotes(e.target.value)}
                            />
                          </Field>
                        </>
                      )}
                    </>
                  )}
                </fieldset>
                {error && (
                  <p role="alert" className="text-destructive">
                    {error}
                  </p>
                )}
              </section>
              <aside className="h-fit space-y-2 rounded-xl border bg-[color-mix(in_srgb,var(--secondary-container)_42%,var(--card))] p-4 text-sm">
                <h3 className="font-heading text-xl text-primary">
                  Réservation
                </h3>
                <p className="break-words">
                  {[
                    values.customerName,
                    values.customerPhone,
                    sources[values.orderSource],
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {selectedZone && (
                  <p>
                    {selectedZone.name} · {formatPrice(selectedZone.price)}
                  </p>
                )}
                {values.deliveryDate && (
                  <p>
                    {pickup ? "Retrait en magasin" : "Livraison"} ·{" "}
                    {formatDate(values.deliveryDate + "T12:00:00")}
                  </p>
                )}
                <p>Bouquets à choisir à la confirmation</p>
                {step === 2 && (
                  <p>
                    Acompte · {formatPrice(withDeposit ? Number(amount) : 0)}
                    {withDeposit && ` · ${PAYMENT_METHOD_LABELS[paymentMethod]}`}
                  </p>
                )}
              </aside>
            </div>
          </div>
          <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
            {step > 0 && !needsReview && (
              <Button
                type="button"
                variant="outline"
                className="mr-auto min-h-11 rounded-full"
                disabled={busy}
                onClick={goBack}
              >
                <ChevronLeft aria-hidden className="size-4" /> Retour
              </Button>
            )}
            {needsReview && !busy ? (
              <Button
                type="button"
                className="min-h-11 flex-1 rounded-full sm:flex-none"
                onClick={close}
              >
                {createdId ? "Ouvrir la fiche" : "Vérifier dans les commandes"}
              </Button>
            ) : (
              <Button
                type="submit"
                className="min-h-11 flex-1 rounded-full sm:flex-none"
                disabled={busy}
              >
                {busy
                  ? "En cours…"
                  : step === 2
                    ? "Créer la réservation"
                    : "Continuer"}
              </Button>
            )}
          </footer>
        </form>
      </DialogContent>
    </Dialog>
  );
}
