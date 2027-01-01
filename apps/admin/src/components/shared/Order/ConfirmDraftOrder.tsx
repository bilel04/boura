"use client";

import { orderKeys } from "@/queries/orders";
import { useQueryClient } from "@tanstack/react-query";
import { FieldError } from "@/components/shared/FieldError";
import { Notice } from "@/components/shared/Notice";
import { useSettingsNavigation, useUnsavedForm } from "@/components/shared/Settings/SettingsNavigation";
import { releaseBack } from "@/lib/history-guard";
import { isUncertain } from "@/lib/pending-entry";
import { ordersService } from "@/services/orders";

import { Stepper } from "@/components/shared/Stepper";

import { ShopSelect } from "@/components/shared/ShopSelect";
import type { Shop } from "@/types";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api/axios";
import { DISCOUNT_BEYOND_ITEMS, discountCents } from "@/lib/discount";
import { PAYMENT_METHODS, type PaymentMethod } from "@/lib/enums";
import { formatDate, formatPrice } from "@/lib/format";
import { useConfirmDraftWithItems } from "@/queries/order-creation";
import { useOrder } from "@/queries/orders";
import {
  walkInItemsSchema,
  type WalkInItemsFormValues,
} from "@/schemas/order.schema";
import type { Order } from "@/types";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, WifiOff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { PAYMENT_METHOD_LABELS } from "./order-payments.helpers";
import { OrderChoice } from "./OrderChoice";
import { Step3Items } from "./Step3Items";

const inputClass =
  "min-h-11 w-full rounded-lg border border-input bg-card px-3 py-2";

const steps = ["Choix des articles", "Paiement"] as const;
const paymentOptions = [
  { value: "none", label: "Aucun nouvel encaissement" },
  { value: "partial", label: "Encaisser une partie du solde" },
  { value: "full", label: "Encaisser le solde" },
] as const;
const discountOptions = ["TND", "%"] as const;

export function ConfirmDraftOrder({ orderId }: { orderId: string }) {
  const query = useOrder(orderId);
  const orderHref = `/orders/${encodeURIComponent(orderId)}`;
  // Pendant un envoi, et tant qu'il reste sans réponse, la saisie reste à l'écran
  const [held, setHeld] = useState<Order>();
  const order = held ?? query.data;
  if (!held && query.isPending) {
    return (
      <div
        className="space-y-4"
        role="status"
        aria-label="Chargement de la pré-commande"
      >
        <Skeleton className="h-9 w-64 max-w-full" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  // Une actualisation ratée n'efface pas une saisie en cours ; un refus, si
  if (!order || (!held && query.error instanceof ApiError && [403, 404].includes(query.error.statusCode))) {
    const status =
      query.error instanceof ApiError ? query.error.statusCode : undefined;
    const denied = status === 403;
    const missing = status === 404;
    return (
      <section className="space-y-4 rounded-xl border bg-card p-5">
        <h1 className="font-heading text-2xl text-primary">
          {denied
            ? "Accès réservé"
            : missing
              ? "Commande introuvable"
              : "Impossible de charger la pré-commande"}
        </h1>
        {!denied && !missing && (
          <Button
            type="button"
            className="min-h-11 rounded-full"
            onClick={() => void query.refetch()}
          >
            Réessayer
          </Button>
        )}
        <Button asChild variant="outline" className="min-h-11 rounded-full">
          <Link href={missing || denied ? "/orders" : orderHref}>
            {missing || denied
              ? "Retour aux commandes"
              : "Retour à la commande"}
          </Link>
        </Button>
      </section>
    );
  }

  if (!held && order.status !== "DRAFT") {
    return (
      <section className="space-y-4 rounded-xl border bg-card p-5">
        <h1 className="font-heading text-2xl text-primary">
          Confirmation indisponible
        </h1>
        <p>La commande {order.orderNumber} n’est plus une pré-commande.</p>
        <Button asChild variant="neutral" className="min-h-11 rounded-full">
          <Link href={orderHref}>Retour à la commande</Link>
        </Button>
      </section>
    );
  }

  return (
    <Confirmation key={orderId} order={order} orderHref={orderHref} onHold={setHeld} />
  );
}

function Confirmation({
  order,
  orderHref,
  onHold,
}: {
  order: Order;
  orderHref: string;
  onHold: (order: Order | undefined) => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(1);
  const paymentFormId = useId();
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(step);

  useEffect(() => {
    if (previousStep.current !== step) stepHeading.current?.focus();
    previousStep.current = step;
  }, [step]);
  const [paymentMode, setPaymentMode] =
    useState<(typeof paymentOptions)[number]["value"]>("none");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [discountMode, setDiscountMode] = useState<(typeof discountOptions)[number]>("TND");
  const [discount, setDiscount] = useState(
    String(order.discountAmount || ""),
  );
  const [discountNotes, setDiscountNotes] = useState(order.discountNotes ?? "");
  const [partialAmount, setPartialAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [overbook, setOverbook] = useState(false);
  const [cashShop, setCashShop] = useState<Shop>(order.shop);
  const locked = useRef(false);
  const [uncertain, setUncertain] = useState(false);
  const [checked, setChecked] = useState<"confirmed" | "draft" | "failed">();
  const [checking, setChecking] = useState(false);
  const [done, setDone] = useState(false);
  const { mutateAsync, isPending } = useConfirmDraftWithItems(order.id);
  const form = useForm<WalkInItemsFormValues>({
    resolver: zodResolver(walkInItemsSchema),
    defaultValues: {
      items: (order.items ?? []).map((item) => ({
        productType: item.productType,
        bouquetId: item.bouquetId ?? undefined,
        bouquetName: item.bouquetName,
        thumbnail: item.bouquetImage ?? undefined,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        customComposition: item.customComposition?.map((product) => ({
          ...product,
          unitPrice: product.unitPrice,
        })),
      })),
    },
  });

  const items = form.watch("items");
  // Calculs en centimes, conformément à la précision des colonnes de paiement.
  const subtotal = items.reduce(
    (sum, item) => sum + Math.round(item.unitPrice * item.quantity * 100),
    0,
  );
  const delivery = Math.round((order.deliveryPrice ?? 0) * 100);
  const previouslyPaid = Math.round((order.paidAmount ?? 0) * 100);
  const beforeDiscount = subtotal + delivery;
  const discountAmount = discountCents(discountMode, discount, subtotal);
  const total = Math.max(0, beforeDiscount - discountAmount);
  const balance = Math.max(0, total - previouslyPaid);
  const payment =
    paymentMode === "full"
      ? balance
      : paymentMode === "partial"
        ? Math.round(Number(partialAmount) * 100)
        : 0;
  const remaining = Math.max(0, balance - payment);

  const asArticles = (list: WalkInItemsFormValues["items"]) =>
    JSON.stringify(list.map((item) => [item.bouquetId ?? item.bouquetName, item.quantity, item.unitPrice]));
  const [initialArticles] = useState(() => asArticles(form.getValues("items")));
  const dirty =
    asArticles(items) !== initialArticles ||
    paymentMode !== "none" ||
    discount !== String(order.discountAmount || "") ||
    discountNotes !== (order.discountNotes ?? "");

  useUnsavedForm({ dirty: (dirty || uncertain) && !done, uncertain, page: true, busy: locked, close: () => {}, title: stepHeading });
  const confirmLeave = useSettingsNavigation();

  function close() {
    if (locked.current) return;
    const go = () => router.replace(orderHref);
    if (!confirmLeave?.(go)) go();
  }

  /** Quitter pour de bon : la protection est retirée avant la navigation. */
  async function finish() {
    setDone(true);
    await releaseBack();
    router.replace(orderHref);
  }

  async function check() {
    if (checking) return;
    setChecking(true);
    try {
      const fresh = await ordersService.getById(order.id);
      if (fresh.status === "DRAFT") {
        setUncertain(false);
        onHold(undefined);
        setChecked("draft");
      } else {
        // La fiche ne doit pas se rouvrir sur l'ancien état gardé en mémoire
        queryClient.setQueryData(orderKeys.detail(order.id), fresh);
        void queryClient.invalidateQueries({ queryKey: orderKeys.all });
        setDone(true);
        setChecked("confirmed");
      }
    } catch {
      setChecked("failed");
    } finally {
      setChecking(false);
    }
  }

  async function next() {
    if (await form.trigger()) setStep(2);
  }

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current || uncertain) return;
    setError("");
    setChecked(undefined);
    if (discountAmount > subtotal) {
      setError(DISCOUNT_BEYOND_ITEMS);
      return;
    }
    if (paymentMode === "partial" && (payment <= 0 || payment >= balance)) {
      setError(
        "Saisissez un encaissement supérieur à zéro et inférieur au solde.",
      );
      return;
    }

    locked.current = true;
    onHold(order);
    try {
      await mutateAsync({
        items: items.map(({ thumbnail, ...item }) => ({
          ...item,
          bouquetImage: thumbnail,
        })),
        paymentAmount: payment / 100,
        paymentMethod: payment > 0 ? paymentMethod : undefined,
        shop: payment > 0 ? cashShop : undefined,
        paymentStatus:
          remaining === 0
            ? "PAID"
            : previouslyPaid + payment > 0
              ? "PARTIAL"
              : "PENDING",
        discountAmount: discountAmount / 100,
        // Un motif vidé part vide : sinon l’API garderait celui de la pré-commande
        discountNotes: discountAmount > 0 ? discountNotes.trim() : undefined,
        overbook: overbook || undefined,
        paymentNotes: payment > 0 ? notes.trim() || undefined : undefined,
      });
      toast.success("Commande confirmée");
      await finish();
    } catch (err) {
      if (isUncertain(err)) {
        setUncertain(true);
        void queryClient.invalidateQueries({ queryKey: orderKeys.detail(order.id) });
      } else {
        onHold(undefined);
        setError((err as ApiError).message);
      }
    } finally {
      locked.current = false;
    }
  }

  return (
    <div className="space-y-5 pb-16 md:pb-0">
      <Button
          type="button"
          variant="link"
          className="min-h-11 px-0"
          onClick={close}
          disabled={isPending}
        >
          <ArrowLeft aria-hidden className="size-4" /> Retour à la commande
        </Button>
      <Stepper label="Étapes de confirmation" steps={steps} current={step - 1} className="grid grid-cols-2" />
      <div className="grid min-w-0 gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
        <section
          aria-labelledby="confirmation-step"
          className="min-w-0 space-y-4 rounded-xl border bg-card p-4 sm:p-6"
        >
          <h2
            id="confirmation-step"
            ref={stepHeading}
            tabIndex={-1}
            className="font-heading text-xl text-primary"
          >
            {steps[step - 1]}
          </h2>
          {step === 1 ? (
            <Step3Items
              watch={form.watch}
              setValue={(name, value, options) =>
                form.setValue(name, value, {
                  ...options,
                  shouldValidate:
                    options?.shouldValidate ??
                    Boolean(form.formState.errors.items),
                })
              }
              errors={form.formState.errors}
              onBack={close}
              onNext={next}
              backLabel="Annuler"
              nextLabel="Continuer"
            />
          ) : (
            <form
              id={paymentFormId}
              onSubmit={confirm}
              className="min-w-0 space-y-4"
            >
              {uncertain && checked !== "confirmed" && (
                <Notice tone="ochre" icon={WifiOff} role="alert">
                  <p className="font-semibold">La réponse n’est pas arrivée</p>
                  <p>La commande est peut-être déjà confirmée. Votre saisie est conservée.</p>
                  {checked === "failed" && <p>Impossible de vérifier pour le moment. Réessayez avec la connexion.</p>}
                  <Button type="button" className="mt-2 min-h-11 rounded-full" disabled={checking} onClick={() => void check()}>
                    {checking ? "Vérification…" : "Vérifier la commande"}
                  </Button>
                </Notice>
              )}
              {checked === "confirmed" && (
                <Notice tone="teal">
                  <p>La commande est bien confirmée. Ne la confirmez pas à nouveau.</p>
                  <Button type="button" className="mt-2 min-h-11 rounded-full" onClick={() => void finish()}>
                    Ouvrir la commande
                  </Button>
                </Notice>
              )}
              {checked === "draft" && (
                <Notice tone="ochre">La commande n’est pas confirmée. Vous pouvez réessayer.</Notice>
              )}
              <fieldset disabled={isPending || uncertain} className="grid min-w-0 gap-4">
                {order.slotId && (
                  <label className="flex min-h-11 items-center gap-2 text-sm">
                    <input type="checkbox" checked={overbook} onChange={(event) => setOverbook(event.target.checked)} />
                    Dépasser la capacité du créneau s’il est complet
                  </label>
                )}
                <legend className="sr-only">Paiement</legend>
                <fieldset className="min-w-0">
                  <legend className="mb-1.5 font-medium">
                    Encaissement
                  </legend>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {paymentOptions.map(({ value, label }) => (
                      <OrderChoice
                        key={value}
                        label={label}
                      >
                        <input
                          type="radio"
                          name={`${paymentFormId}-mode`}
                          className="peer sr-only"
                          checked={paymentMode === value}
                          onChange={() => setPaymentMode(value)}
                        />
                      </OrderChoice>
                    ))}
                  </div>
                </fieldset>
                {paymentMode === "partial" && (
                  <label className="grid gap-1.5 font-medium">
                    Montant encaissé (TND)
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      value={partialAmount}
                      onChange={(event) => setPartialAmount(event.target.value)}
                      className={inputClass}
                    />
                  </label>
                )}
                {paymentMode !== "none" && balance > 0 && (
                  <fieldset className="min-w-0">
                    <legend className="mb-1.5 font-medium">
                      Moyen de paiement
                    </legend>
                    <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                      {PAYMENT_METHODS.map((method) => (
                        <OrderChoice
                          key={method}
                          label={PAYMENT_METHOD_LABELS[method]}
                        >
                          <input
                            type="radio"
                            name={`${paymentFormId}-method`}
                            className="peer sr-only"
                            checked={paymentMethod === method}
                            onChange={() => setPaymentMethod(method)}
                          />
                        </OrderChoice>
                      ))}
                    </div>
                  </fieldset>
                )}
                {paymentMode !== "none" && balance > 0 && (
                  <ShopSelect label="Caisse qui encaisse" value={cashShop} onChange={setCashShop} />
                )}
                <fieldset className="grid min-w-0 gap-2">
                  <legend className="mb-1.5 font-medium">Unité de remise</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {discountOptions.map((value) => (
                      <OrderChoice
                        key={value}
                        label={value}
                      >
                        <input
                          type="radio"
                          name={`${paymentFormId}-discount`}
                          className="peer sr-only"
                          checked={discountMode === value}
                          onChange={() => {
                            setDiscountMode(value);
                            setDiscount("");
                          }}
                        />
                      </OrderChoice>
                    ))}
                  </div>
                </fieldset>
                <label className="grid gap-1.5 font-medium">
                  Remise sur les articles (facultatif)
                  <input
                    type="number"
                    min="0"
                    max={discountMode === "%" ? 100 : undefined}
                    step="0.01"
                    value={discount}
                    onChange={(event) => setDiscount(event.target.value)}
                    className={inputClass}
                  />
                </label>
                {discountAmount > 0 && (
                  <label className="grid gap-1.5 font-medium">
                    Motif de la remise (facultatif)
                    <input
                      value={discountNotes}
                      maxLength={500}
                      onChange={(event) => setDiscountNotes(event.target.value)}
                      className={inputClass}
                    />
                  </label>
                )}
                {payment > 0 && (
                  <label className="grid gap-1.5 font-medium">
                    Note d’encaissement (facultatif)
                    <input
                      value={notes}
                      onChange={(event) => setNotes(event.target.value)}
                      className={inputClass}
                    />
                  </label>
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
          aria-labelledby="confirmation-summary"
          className="h-fit min-w-0 space-y-3 rounded-xl border bg-[color-mix(in_srgb,var(--secondary-container)_42%,var(--card))] p-4"
        >
          <h2
            id="confirmation-summary"
            className="font-heading text-lg text-primary"
          >
            Pré-commande {order.orderNumber}
          </h2>
          <div className="rounded-xl bg-warning-soft p-3 text-warning-ink">
            <p className="text-sm font-semibold">Reste à payer</p>
            <p className="font-heading text-3xl tabular-nums">{formatPrice((step === 2 ? remaining : balance) / 100)}</p>
            <p className="text-sm">Acompte déjà encaissé : {formatPrice(previouslyPaid / 100)}</p>
          </div>
          <p className="break-words">{order.customerName}</p>
          <p className="text-muted-foreground">
            {order.deliveryType === "MAGASIN" ? "Retrait" : "Livraison"} ·{" "}
            {order.deliveryDate
              ? formatDate(order.deliveryDate.slice(0, 10) + "T12:00:00")
              : "Date à préciser"}
          </p>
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
                  {formatPrice(item.unitPrice * item.quantity)}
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
                <dd className="whitespace-nowrap">−{formatPrice(discountAmount / 100)}</dd>
              </div>
            )}
            <div className="flex justify-between gap-2 font-semibold">
              <dt>Nouveau total</dt>
              <dd>{formatPrice(total / 100)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Déjà encaissé</dt>
              <dd>{formatPrice(previouslyPaid / 100)}</dd>
            </div>
            {step === 2 && payment > 0 && (
              <div className="flex justify-between gap-2">
                <dt>À encaisser</dt>
                <dd className="text-right">
                  {formatPrice(payment / 100)}
                  <span className="block text-xs text-muted-foreground">
                    {PAYMENT_METHOD_LABELS[paymentMethod]}
                  </span>
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-2 font-semibold text-primary">
              <dt>Reste à payer</dt>
              <dd>{formatPrice((step === 2 ? remaining : balance) / 100)}</dd>
            </div>
          </dl>
        </aside>
        {step === 2 && (
          <div className="flex flex-wrap justify-end gap-2 border-t pt-4 md:col-span-2">
            <Button
              type="button"
              variant="neutral"
              className="min-h-11 rounded-full"
              disabled={isPending || uncertain}
              onClick={() => {
                setError("");
                setStep(1);
              }}
            >
              Retour
            </Button>
            <Button
              type="submit"
              form={paymentFormId}
              className="min-h-11 flex-1 rounded-full sm:flex-none"
              disabled={isPending || uncertain || checked === "confirmed"}
            >
              {isPending ? "Confirmation en cours…" : "Confirmer la commande"}
            </Button>
          </div>
        )}
      </div>
      {/* Sur mobile, les montants restent sous les yeux pendant qu'on change les quantités */}
      <dl aria-label="Montants" className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-3 gap-2 border-t bg-card px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-sm tabular-nums md:hidden">
        <div><dt className="text-muted-foreground">Nouveau total</dt><dd className="font-semibold">{formatPrice(total / 100)}</dd></div>
        <div><dt className="text-muted-foreground">Acompte</dt><dd className="font-semibold">{formatPrice(previouslyPaid / 100)}</dd></div>
        <div className="text-right"><dt className="text-muted-foreground">Reste à payer</dt><dd className="font-semibold text-primary">{formatPrice((step === 2 ? remaining : balance) / 100)}</dd></div>
      </dl>
    </div>
  );
}
