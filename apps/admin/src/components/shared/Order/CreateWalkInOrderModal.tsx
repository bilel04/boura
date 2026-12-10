"use client";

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
import { formatDate, formatPrice } from "@/lib/format";
import { useDeliveryZones } from "@/queries/delivery-zones";
import { useCreateWalkInOrder } from "@/queries/order-creation";
import { walkInItemsSchema, walkInOrderSchema } from "@/schemas/order.schema";
import type {
  WalkInItemsFormValues,
  WalkInOrderFormValues,
} from "@/schemas/order.schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { addDays } from "date-fns";
import { useRouter } from "next/navigation";
import { useRef, useState, type RefObject } from "react";
import type { FormEvent, ReactNode } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { PAYMENT_METHOD_LABELS } from "./order-payments.helpers";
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
const inputClass =
  "min-h-11 w-full rounded-lg border border-herbier-field bg-background px-3 py-2";

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="grid gap-1.5 font-medium">
      {label}
      {children}
      {error && (
        <span role="alert" className="text-destructive">
          {error}
        </span>
      )}
    </label>
  );
}

interface ModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly triggerRef: RefObject<HTMLButtonElement | null>;
}

export function CreateWalkInOrderModal({ open, ...props }: ModalProps) {
  return open ? <WalkInOrder {...props} /> : null;
}

function WalkInOrder({ onClose, triggerRef }: Omit<ModalProps, "open">) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("PENDING");
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [partialPayment, setPartialPayment] = useState("");
  const [discount, setDiscount] = useState("");
  const [discountUnit, setDiscountUnit] = useState("TND");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [error, setError] = useState("");
  const [verifySale, setVerifySale] = useState(false);
  const submitting = useRef(false);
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
  // Les montants de la caisse sont persistés avec deux décimales.
  const subtotal = items.reduce(
    (sum, item) => sum + Math.round(item.quantity * item.unitPrice * 100),
    0,
  );
  const delivery = Math.round(Number(zone?.price ?? 0) * 100);
  const gross = subtotal + delivery;
  const discountAmount =
    discountUnit === "%"
      ? Math.round((gross * Number(discount)) / 100)
      : Math.round(Number(discount) * 100);
  const total = Math.max(0, gross - discountAmount);
  const received =
    paymentStatus === "PAID"
      ? total
      : paymentStatus === "PARTIAL"
        ? Math.round(Number(partialPayment) * 100)
        : 0;
  const remaining = Math.max(0, total - received);
  const savedStatus = total === 0 ? "PAID" : paymentStatus;

  function close() {
    if (!submitting.current) onClose();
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
              : ["deliveryType", "deliveryZone", "deliveryDate"],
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
    if (discountAmount > gross) {
      setError("La remise ne peut pas dépasser le montant de la commande.");
      return;
    }
    if (paymentStatus === "PARTIAL" && (received <= 0 || received >= total)) {
      setError("Saisissez un montant supérieur à zéro et inférieur au total.");
      return;
    }

    submitting.current = true;
    try {
      const sale = await mutateAsync({
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        customerEmail: order.customerEmail || undefined,
        orderSource: order.orderSource,
        deliveryType: order.deliveryType,
        deliveryDate: order.deliveryDate,
        deliveryZone: zone?.name,
        deliveryNotes: isDelivery
          ? order.deliveryNotes || undefined
          : undefined,
        notes: order.notes || undefined,
        items: items.map(({ thumbnail, ...item }) => ({
          ...item,
          bouquetImage: thumbnail,
        })),
        discountAmount: discountAmount / 100,
        paymentAmount: received / 100,
        paymentStatus: savedStatus,
        paymentMethod: received > 0 ? method : undefined,
        paymentNotes:
          received > 0 ? paymentNotes.trim() || undefined : undefined,
      });
      toast.success(`Commande ${sale.orderNumber} créée`);
      onClose();
      router.push(`/orders/${sale.id}`);
    } catch (err) {
      const uncertain =
        !(err instanceof ApiError) ||
        err.statusCode === 0 ||
        err.statusCode >= 500;
      setVerifySale(uncertain);
      setError(
        uncertain
          ? "L’enregistrement n’a pas pu être confirmé. Vérifiez la liste des commandes avant de ressaisir cette vente."
          : err.message,
      );
    } finally {
      submitting.current = false;
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        restoreFocusTo={triggerRef}
        showCloseButton={false}
        className="max-h-[92dvh] overflow-y-auto bg-herbier-canvas p-5 sm:max-w-4xl sm:p-7"
      >
        <header className="flex items-start justify-between gap-2">
          <div>
            <DialogTitle className="text-2xl text-primary">
              Commande sur place
            </DialogTitle>
            <DialogDescription>
              Étape {step + 1} sur 4 · {steps[step]}
            </DialogDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 rounded-full"
            onClick={close}
            disabled={isPending}
          >
            Fermer
          </Button>
        </header>
        <ol className="hidden grid-cols-4 gap-2 text-sm sm:grid">
          {steps.map((label, index) => (
            <li
              key={label}
              aria-current={index === step ? "step" : undefined}
              className={`border-t-2 pt-2 ${index <= step ? "border-primary font-medium text-primary" : "border-border text-muted-foreground"}`}
            >
              {index + 1}. {label}
            </li>
          ))}
        </ol>
        <div className="grid min-w-0 gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,16rem)]">
          {step === 2 ? (
            <Step3Items
              watch={itemsForm.watch}
              setValue={itemsForm.setValue}
              errors={itemsForm.formState.errors}
              onBack={back}
              onNext={advance}
              nextLabel="Continuer"
            />
          ) : (
            <form onSubmit={submit} className="min-w-0 space-y-4">
              <fieldset
                disabled={isPending || verifySale}
                className="grid gap-4"
              >
                <legend className="sr-only">{steps[step]}</legend>
                {step === 0 && (
                  <>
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
                    <Field
                      label="E-mail (facultatif)"
                      error={errors.customerEmail?.message}
                    >
                      <input
                        className={inputClass}
                        type="email"
                        autoComplete="email"
                        {...orderForm.register("customerEmail")}
                      />
                    </Field>
                    <Field label="Origine de la commande">
                      <select
                        className={inputClass}
                        {...orderForm.register("orderSource")}
                      >
                        {ORDER_SOURCES.map((source) => (
                          <option key={source} value={source}>
                            {sourceLabels[source]}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </>
                )}
                {step === 1 && (
                  <>
                    <Field label="Mode de remise">
                      <select
                        className={inputClass}
                        {...orderForm.register("deliveryType")}
                      >
                        {DELIVERY_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {deliveryLabels[type]}
                          </option>
                        ))}
                      </select>
                    </Field>
                    {isDelivery && (
                      <>
                        <Field
                          label="Zone de livraison"
                          error={errors.deliveryZone?.message}
                        >
                          <select
                            className={inputClass}
                            {...orderForm.register("deliveryZone")}
                          >
                            <option value="">
                              {zones.isPending
                                ? "Chargement des zones…"
                                : "Sélectionner une zone"}
                            </option>
                            {zones.data?.map((zone) => (
                              <option key={zone.id} value={zone.name}>
                                {zone.name} · {formatPrice(zone.price)}
                              </option>
                            ))}
                          </select>
                        </Field>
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
                        <Field label="Notes de livraison (facultatif)">
                          <input
                            className={inputClass}
                            {...orderForm.register("deliveryNotes")}
                          />
                        </Field>
                      </>
                    )}
                    <Field
                      label="Date prévue"
                      error={errors.deliveryDate?.message}
                    >
                      <input
                        className={inputClass}
                        type="date"
                        required
                        min={today}
                        {...orderForm.register("deliveryDate")}
                      />
                    </Field>
                    <div className="flex gap-2">
                      {["Aujourd’hui", "Demain"].map((label, index) => (
                        <Button
                          type="button"
                          variant="outline"
                          className="min-h-11 rounded-full"
                          key={label}
                          onClick={() =>
                            orderForm.setValue(
                              "deliveryDate",
                              formatDate(
                                addDays(new Date(), index),
                                "yyyy-MM-dd",
                              ),
                              { shouldValidate: true },
                            )
                          }
                        >
                          {label}
                        </Button>
                      ))}
                    </div>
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
                    <Field label="Statut du paiement">
                      <select
                        className={inputClass}
                        value={paymentStatus}
                        onChange={(event) =>
                          setPaymentStatus(event.target.value as PaymentStatus)
                        }
                      >
                        {PAYMENT_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {statusLabels[status]}
                          </option>
                        ))}
                      </select>
                    </Field>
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
                    {paymentStatus !== "PENDING" && (
                      <>
                        <Field label="Moyen de paiement">
                          <select
                            className={inputClass}
                            value={method}
                            onChange={(event) =>
                              setMethod(event.target.value as PaymentMethod)
                            }
                          >
                            {PAYMENT_METHODS.map((method) => (
                              <option key={method} value={method}>
                                {PAYMENT_METHOD_LABELS[method]}
                              </option>
                            ))}
                          </select>
                        </Field>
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
                    <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
                      <Field label="Remise (facultatif)">
                        <input
                          className={inputClass}
                          type="number"
                          min="0"
                          step="0.01"
                          max={discountUnit === "%" ? 100 : undefined}
                          value={discount}
                          onChange={(event) => setDiscount(event.target.value)}
                        />
                      </Field>
                      <Field label="Unité">
                        <select
                          className={inputClass}
                          value={discountUnit}
                          onChange={(event) => {
                            setDiscountUnit(event.target.value);
                            setDiscount("");
                          }}
                        >
                          <option value="TND">TND</option>
                          <option value="%">%</option>
                        </select>
                      </Field>
                    </div>
                  </>
                )}
              </fieldset>
              {error && (
                <p role="alert" className="text-destructive">
                  {error}
                </p>
              )}
              <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 rounded-full"
                  disabled={isPending}
                  onClick={step === 0 || verifySale ? close : back}
                >
                  {verifySale
                    ? "Revenir aux commandes"
                    : step === 0
                      ? "Annuler"
                      : "Retour"}
                </Button>
                {!verifySale && (
                  <Button
                    type="submit"
                    className="min-h-11 rounded-full"
                    disabled={isPending}
                  >
                    {isPending
                      ? "Création en cours…"
                      : step === 3
                        ? "Créer la commande"
                        : "Continuer"}
                  </Button>
                )}
              </div>
            </form>
          )}
          <aside className="h-fit min-w-0 space-y-3 rounded-xl border bg-card p-4">
            <h3 className="font-heading text-lg text-primary">Récapitulatif</h3>
            {order.customerName && (
              <p className="break-words">
                {order.customerName} · {order.customerPhone}
              </p>
            )}
            <p className="text-muted-foreground">
              {deliveryLabels[order.deliveryType]}
              {zone && ` · ${zone.name}`}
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
                      <dt>Remise</dt>
                      <dd>−{formatPrice(discountAmount / 100)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-2 font-semibold">
                    <dt>Total</dt>
                    <dd>{formatPrice(total / 100)}</dd>
                  </div>
                  {step === 3 && (
                    <>
                      <div className="flex justify-between gap-2">
                        <dt>À encaisser</dt>
                        <dd>{formatPrice(received / 100)}</dd>
                      </div>
                      <div className="flex justify-between gap-2 font-semibold text-primary">
                        <dt>Reste à payer</dt>
                        <dd>{formatPrice(remaining / 100)}</dd>
                      </div>
                    </>
                  )}
                </dl>
              </>
            )}
          </aside>
        </div>
      </DialogContent>
    </Dialog>
  );
}
