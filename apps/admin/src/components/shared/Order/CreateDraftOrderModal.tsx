"use client";

import { SHOP_LABELS, ShopSelect } from "@/components/shared/ShopSelect";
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
import { capitalize, formatDate, formatHours, formatPrice, formatShortDay } from "@/lib/format";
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
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { FormEvent, ReactNode, RefObject } from "react";
import { useForm, type UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import { PAYMENT_METHOD_LABELS } from "./order-payments.helpers";
import { OrderChoice } from "./OrderChoice";
import { GiftFields, orderExtras, type GiftValues } from "./GiftFields";
import { ReservationSlots, useReservationSlot } from "./ReservationSlots";

const steps = ["Client", "Date et livraison", "Acompte"];
const sources = {
  PHONE: "Téléphone",
  MAGASIN: "En boutique",
  FACEBOOK: "Facebook",
  INSTAGRAM: "Instagram",
};
const deliveryLabels = {
  LIVRAISON: "Livraison",
  MAGASIN: "Retrait en boutique",
};
type DateChoice = "today" | "next" | "after" | "custom";
/** « Aujourd’hui », les deux jours suivants par leur nom, puis une date au choix. */
const dateChoices = (): { value: DateChoice; label: string; date?: string }[] => {
  const at = (days: number) => formatDate(addDays(new Date(), days), "yyyy-MM-dd");
  const short = (date: string) => capitalize(formatShortDay(date).replace(/ [^ ]+$/, ""));
  return [
    { value: "today", label: "Aujourd’hui", date: at(0) },
    { value: "next", label: short(at(1)), date: at(1) },
    { value: "after", label: short(at(2)), date: at(2) },
    { value: "custom", label: "Autre date" },
  ];
};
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

function Summary({ term, children }: { readonly term: string; readonly children: ReactNode }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-3">
      <dt className="text-muted-foreground">{term}</dt>
      <dd className="min-w-0 break-words font-medium">{children}</dd>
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
  const [dateChoice, setDateChoice] = useState<DateChoice | null>(null);
  const [withNote, setWithNote] = useState(false);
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
  // Le dépassement vaut pour le créneau et la date où il a été coché, pas pour un autre
  const [overbookFor, setOverbookFor] = useState<string>();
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
      deliveryAddress: "",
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
  const slotId = values.slotId ?? "";
  const { setValue } = form;
  const [droppedSlot, setDroppedSlot] = useState(false);
  const clearSlot = useCallback(() => {
    setValue("slotId", "");
    setDroppedSlot(true);
  }, [setValue]);
  const overbookKey = `${values.deliveryDate} ${slotId}`;
  const overbook = overbookFor === overbookKey;
  const slot = useReservationSlot({
    date: values.deliveryDate,
    shop,
    type: values.deliveryType,
    value: slotId,
    onStale: clearSlot,
  });
  // Un jour fermé, ou un créneau complet sans la case cochée : on ne va pas plus loin
  const blocked = step === 1 && (slot.unread || slot.closed || (slot.full && !overbook));

  useEffect(() => {
    if (dateChoice === "custom") form.setFocus("deliveryDate");
  }, [dateChoice, form]);

  function selectDate({ value, date }: ReturnType<typeof dateChoices>[number]) {
    setDateChoice(value);
    if (date) form.setValue("deliveryDate", date, { shouldValidate: true });
  }

  function finish(id: string) {
    onClose();
    // Sans e-mail, le client n'a rien reçu : la fiche s'ouvre sur le message à lui envoyer
    router.push(`/orders/${id}${form.getValues("customerEmail") ? "" : "?message=RECEIVED"}`);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (locked.current || needsReview || blocked) return;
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
        deliveryAddress: pickup ? undefined : values.deliveryAddress || undefined,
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
        setError("La réponse n’est pas arrivée. La réservation existe peut-être déjà.");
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
                  {steps[step]}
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
                          Origine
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
                        <>
                          <ShopSelect label="Boutique de retrait" value={shop} onChange={(next) => setPicked({ place, shop: next })} />
                          <p className="text-muted-foreground">Retrait en boutique sans frais de livraison.</p>
                        </>
                      ) : (
                        <>
                          <fieldset
                            className="min-w-0"
                            aria-invalid={Boolean(errors.deliveryZone)}
                            aria-describedby={errors.deliveryZone ? `${formId}-zone-error` : undefined}
                          >
                            <legend className="mb-1.5 font-medium">Zone</legend>
                            <div className="grid gap-1 rounded-xl bg-secondary-fixed p-1 sm:grid-cols-2">
                              {zones.data?.map((zone) => (
                                <OrderChoice
                                  key={zone.id}
                                  label={`${zone.name} · ${formatPrice(zone.price).replace(" TND", "")}`}
                                  selected={values.deliveryZone === zone.name}
                                >
                                  <input type="radio" className="peer sr-only" value={zone.name} {...form.register("deliveryZone")} />
                                </OrderChoice>
                              ))}
                            </div>
                            {errors.deliveryZone && (
                              <p id={`${formId}-zone-error`} role="alert" className="mt-1 text-destructive">
                                {errors.deliveryZone.message}
                              </p>
                            )}
                          </fieldset>
                          {zones.isError && (
                            <Button type="button" variant="outline" onClick={() => zones.refetch()}>
                              Recharger les zones
                            </Button>
                          )}
                          <Field label="Adresse">
                            <input className={input} {...form.register("deliveryAddress")} />
                          </Field>
                          <ShopSelect label="Boutique qui prépare" value={shop} onChange={(next) => setPicked({ place, shop: next })} />
                        </>
                      )}
                      <fieldset className="min-w-0">
                        <legend className="mb-1.5 font-medium">Date</legend>
                        <div className="grid grid-cols-2 gap-1 rounded-xl bg-secondary-fixed p-1 sm:grid-cols-4">
                          {dateChoices().map((choice) => (
                            <OrderChoice
                              key={choice.value}
                              label={choice.label}
                              selected={dateChoice === choice.value}
                            >
                              <input
                                type="radio"
                                name={`${formId}-delivery-date-choice`}
                                className="peer sr-only"
                                checked={dateChoice === choice.value}
                                onChange={() => selectDate(choice)}
                              />
                            </OrderChoice>
                          ))}
                        </div>
                      </fieldset>
                      {dateChoice === "custom" ? (
                        <Field
                          label="Date prévue"
                          error={errors.deliveryDate?.message}
                        >
                          <input
                            className={input}
                            type="date"
                            required
                            min={today}
                            {...form.register("deliveryDate")}
                          />
                        </Field>
                      ) : (
                        errors.deliveryDate && <p role="alert" className="text-destructive">{errors.deliveryDate.message}</p>
                      )}
                      {values.deliveryDate && (
                        <ReservationSlots
                          state={slot}
                          value={slotId}
                          dropped={droppedSlot}
                          overbook={overbook}
                          onChange={(next) => {
                            setDroppedSlot(false);
                            form.setValue("slotId", next);
                          }}
                          onOverbook={(checked) => setOverbookFor(checked ? overbookKey : undefined)}
                        />
                      )}
                      <GiftFields form={form as unknown as UseFormReturn<GiftValues>} />
                      {withNote ? (
                        <>
                          <Field label="Notes de livraison (facultatif)">
                            <input
                              className={input}
                              autoFocus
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
                      ) : (
                        <Button type="button" variant="link" className="min-h-11 justify-self-start px-0" onClick={() => setWithNote(true)}>
                          Ajouter une note
                        </Button>
                      )}
                    </>
                  )}
                  {step === 2 && (
                    <>
                      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-2 font-medium">
                        Encaisser un acompte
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
                  Résumé
                </h3>
                <dl className="space-y-2">
                  <Summary term="Client">
                    {[
                      values.customerName,
                      values.customerPhone,
                      sources[values.orderSource],
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </Summary>
                  {values.deliveryDate && (
                    <Summary term="Créneau">
                      {capitalize(formatShortDay(values.deliveryDate))}
                      {slot.selected && ` · ${formatHours(slot.selected.startTime, slot.selected.endTime)}`}
                    </Summary>
                  )}
                  {pickup ? (
                    <Summary term="Retrait">{SHOP_LABELS[shop]}</Summary>
                  ) : (
                    selectedZone && <Summary term="Livraison">{selectedZone.name} · {formatPrice(selectedZone.price)}</Summary>
                  )}
                  {step === 2 && (
                    <Summary term="Acompte">
                      {formatPrice(withDeposit ? Number(amount) : 0)}
                      {withDeposit && ` · ${PAYMENT_METHOD_LABELS[paymentMethod]}`}
                    </Summary>
                  )}
                </dl>
                <p>Bouquets à choisir à la confirmation</p>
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
                disabled={busy || blocked}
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
