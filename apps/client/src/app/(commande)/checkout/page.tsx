"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";

import { Alert, STEP_TITLES, StepProgress } from "@/components/checkout/fields";
import { PriceChanged, SendOutcome, Warning, type Outcome, type PriceLine } from "@/components/checkout/notices";
import { totalNote } from "@/components/checkout/order-totals";
import { ContactStep, OrderCard, RecipientStep, ReviewStep, WhenWhereStep, type ShopChoice } from "@/components/checkout/steps";
import { longDate } from "@/components/checkout/calendar";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { PageShell } from "@/components/ui/page-shell";
import { useCart } from "@/contexts/cart";
import { useDeliveryZones } from "@/hooks/use-delivery-zones";
import { useCreateOrder } from "@/hooks/use-orders";
import { usePaymentOptions } from "@/hooks/use-payment-options";
import { useShopInfo } from "@/hooks/use-shop-info";
import { useOpenSlots } from "@/hooks/use-slots";
import { bouquetsService } from "@/lib/api/bouquets-service";
import { ApiError } from "@/lib/api/client";
import ordersService from "@/lib/api/orders-service";
import type { CreateOrderDTO } from "@/lib/api/types";
import {
  EMPTY_DRAFT, giftDelivery, loadSaved, newSaved, paymentChoices, store, validate,
  type Draft, type Errors, type Step,
} from "@/lib/checkout/draft";
import { deliveryFee, totalOf } from "@/lib/checkout/price";
import { formatPrice } from "@/lib/format";
import { trackingPath } from "@/lib/tracking-link";
import { cn } from "@/lib/utils";
import { ArrowLeft } from "lucide-react";

interface Failure {
  title: string;
  text: string;
  /** La boutique a déjà reçu une commande sous cet identifiant. */
  reused?: boolean;
}

const Shell = ({ children, wide }: { readonly children: ReactNode; readonly wide?: boolean }) => (
  <PageShell>
    <Container className={cn("max-w-xl py-6 lg:py-10", wide && "lg:max-w-6xl")}>{children}</Container>
  </PageShell>
);

/** Au-delà, on dit que l'envoi dure : la requête abandonne à dix secondes. */
const SLOW_AFTER = 5000;
const BACK = "mb-4 inline-flex min-h-11 items-center gap-2 text-brand-dark underline";

/** Pourquoi la vérification n’a rien dit : la connexion n’est pas toujours en cause. */
function checkFailure(status: number) {
  if (status === 0) return "La vérification n’a pas abouti. Vérifiez votre connexion puis réessayez.";
  if (status === 429) return "Trop d’essais. Patientez quelques minutes avant de vérifier à nouveau.";
  return "La vérification n’est pas disponible pour le moment.";
}

/** Ce qui reste de la saisie quand le créneau est à rechoisir. */
function kept(draft: Draft) {
  if (!draft.isGift || !draft.recipientName.trim()) return "Le reste de votre saisie est gardé.";
  const others = [draft.recipientPhone && "son numéro", draft.address.trim() && "l’adresse", draft.cardMessage.trim() && "le mot de la carte"].filter(Boolean);
  const all = [`le nom de ${draft.recipientName.trim()}`, ...others];
  const last = all.pop();
  return `Nous gardons ${all.length ? `${all.join(", ")} et ${last}` : last}.`;
}

const noSubscription = () => () => {};

export default function CheckoutPage() {
  // Le brouillon vit dans l'onglet : rien à lire avant d'être dans le navigateur
  const inBrowser = useSyncExternalStore(noSubscription, () => true, () => false);
  return inBrowser ? <Tunnel /> : <Shell><p role="status">Chargement…</p></Shell>;
}

function initial() {
  const loaded = loadSaved();
  if (!loaded) return { ...newSaved(), resumed: false };
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis" }).format(new Date());
  const past = loaded.draft.date !== "" && loaded.draft.date < today;
  return {
    ...loaded,
    draft: past ? { ...loaded.draft, date: "", slotId: "" } : loaded.draft,
    step: past && loaded.step > 2 ? 2 : loaded.step,
    resumed: loaded.draft.isGift !== null,
  };
}

function Tunnel() {
  const router = useRouter();
  const { state, clearCart, updatePrices } = useCart();
  const createOrder = useCreateOrder();
  const shopInfo = useShopInfo();
  const zones = useDeliveryZones();

  const [start] = useState(initial);
  const [draft, setDraft] = useState<Draft>(start.draft);
  const [step, setStep] = useState<Step>(start.step);
  const [clientRequestId, setClientRequestId] = useState(start.clientRequestId);
  const [resumed, setResumed] = useState(start.resumed);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<Failure | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [acceptError, setAcceptError] = useState("");
  const [placed, setPlaced] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [lostSlot, setLostSlot] = useState("");
  const [priceChange, setPriceChange] = useState<{ previousTotal: number | null; fee: number; prices: Record<string, number> } | null>(null);
  const [slow, setSlow] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(step);

  const quantity = state.items.reduce((count, item) => count + item.quantity, 0);
  const bouquetIds = state.items.map((item) => item.bouquetId);
  const day = useOpenSlots(draft, draft.date, draft.date, quantity, bouquetIds);
  const slot = day.data?.find((candidate) => candidate.slotId === draft.slotId);
  const paymentOptions = usePaymentOptions(draft.date, draft.slotId);
  const choices = paymentOptions.data ? paymentChoices(draft, paymentOptions.data) : [];
  // Jamais de remplacement en silence : un virement choisi ne part pas en espèces
  const choice = draft.paymentChoice
    ? choices.find((offered) => offered === draft.paymentChoice)
    : choices[0];

  const shops: ShopChoice[] = [
    { id: "MIDOUN", name: "Boura Midoun", address: shopInfo.address },
    ...(shopInfo.houmtSoukActive === "true" && shopInfo.houmtSoukAddress
      ? [{ id: "HOUMT_SOUK" as const, name: "Boura Houmt Souk", address: shopInfo.houmtSoukAddress }]
      : []),
  ];
  const delivery = draft.deliveryType === "LIVRAISON";
  const fee = deliveryFee(draft, zones.data, zones.isError);
  const total = totalOf(state.total, fee);
  // Une zone choisie dont le tarif manque : on n'avance pas
  const feeUnknown = total === null && draft.deliveryZone !== "";

  useEffect(() => {
    if (!placed) store({ draft, step, clientRequestId });
  }, [draft, step, clientRequestId, placed]);

  // Chaque étape annonce son titre au clavier et au lecteur d'écran
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    heading.current?.focus();
    window.scrollTo(0, 0);
  }, [step]);

  useEffect(() => {
    if (!createOrder.isPending) return;
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER);
    return () => clearTimeout(timer);
  }, [createOrder.isPending]);

  const slotLabel = slot ? `${slot.startTime} – ${slot.endTime}` : "";

  const update = (patch: Partial<Draft>) => {
    // Changer de lieu libère le créneau : on dit lequel, et pourquoi
    if (draft.slotId && patch.slotId === "" && ("deliveryType" in patch || "deliveryZone" in patch || "shop" in patch)) {
      const where = delivery ? `la livraison à ${draft.deliveryZone}` : `le retrait à ${shops.find((shop) => shop.id === draft.shop)?.name ?? "la boutique"}`;
      setLostSlot(`Votre créneau ${slotLabel} valait pour ${where}. Les places dépendent du lieu.`);
    }
    // L’ancien et le nouveau prix comparés ne valent que pour le lieu refusé
    if ("deliveryType" in patch || "deliveryZone" in patch || "shop" in patch) setPriceChange(null);
    if (patch.slotId) {
      setLostSlot("");
      setFailure(null);
    }
    setDraft((current) => ({ ...current, ...patch }));
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(patch) as (keyof Draft)[]) delete next[key];
      return next;
    });
  };

  const focusError = () =>
    requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid]')?.focus());

  const go = (next: Step) => {
    setFailure(null);
    setLostSlot("");
    setResumed(false);
    setStep(next);
  };

  const blocked = (current: Step) => {
    const found = validate(current, { ...draft, paymentChoice: choice ?? null });
    if (current === 2 && feeUnknown) {
      found.deliveryZone = zones.data
        ? "Cette zone n’est plus proposée"
        : "Les frais de livraison ne se chargent pas. Vérifiez votre connexion";
    }
    if (current === 3 && !paymentOptions.data) {
      found.paymentChoice = "Les moyens de paiement ne se chargent pas. Vérifiez votre connexion";
    } else if (current === 3 && choice !== "CASH" && paymentOptions.data?.dueAt === null) {
      found.paymentChoice = "Ce créneau est trop proche pour un paiement d’avance";
    }
    if (Object.keys(found).length === 0) return false;
    reject(current, found);
    return true;
  };

  const reject = (current: Step, found: Errors) => {
    if (current === 2 && zones.isError) void zones.refetch();
    if (current === 3 && paymentOptions.isError) void paymentOptions.refetch();
    setErrors(found);
    setStep(current);
    focusError();
  };

  /**
   * La place se vérifie en quittant l'étape, pas à l'envoi : après une coupure, la
   * première commande a pu prendre la dernière, et le renvoi doit passer.
   */
  const slotGone = () => {
    if (slot?.available) return false;
    if (day.data) update({ slotId: "" });
    else void day.refetch();
    reject(2, { slotId: day.data ? "Choisissez un créneau disponible" : "Les créneaux se chargent, réessayez dans un instant" });
    return true;
  };

  const retype = async (error: ApiError) => {
    if (error.code === "PRICE_CHANGED") {
      const before = {
        previousTotal: total,
        fee: fee.kind === "zone" ? fee.price : 0,
        prices: Object.fromEntries(state.items.map((item) => [item.bouquetId, item.price])),
      };
      try {
        const bouquets = await Promise.all(state.items.map((item) => bouquetsService.getBouquetBySlug(item.slug)));
        // Avant le panier : des tarifs restés anciens donneraient un faux « nouveau total »
        await zones.refetch({ throwOnError: true });
        updatePrices(Object.fromEntries(bouquets.map((bouquet, index) => {
          const price = bouquet.effectivePrice ?? bouquet.price;
          if (price == null) throw new Error("Prix indisponible");
          return [state.items[index].bouquetId, price];
        })));
      } catch {
        return setFailure({ title: "Le prix a changé", text: "Impossible d’actualiser les prix. Vérifiez votre connexion puis envoyez à nouveau." });
      }
      return setPriceChange(before);
    }
    if (error.code === "SLOT_FULL" || error.code === "SLOT_UNAVAILABLE" || error.code === "SLOT_TOO_SOON_TO_PREPAY") {
      update({ slotId: "" });
      setStep(2);
      void day.refetch();
      return setFailure(
        error.code === "SLOT_FULL"
          ? { title: `Le créneau ${slot ? `${slotLabel} ` : ""}vient de se remplir`, text: `Choisissez-en un autre. ${kept(draft)}` }
          : { title: "Choisissez un autre créneau", text: error.message },
      );
    }
    if (error.code === "ZONE_UNAVAILABLE") {
      update({ deliveryZone: "", slotId: "" });
      setStep(2);
      void zones.refetch();
      return setFailure({ title: "Choisissez une autre zone", text: error.message });
    }
    if (error.code === "REQUEST_REUSED") {
      return setFailure({
        title: "Une commande a déjà été enregistrée",
        text: "Votre premier envoi est arrivé, avec un autre contenu. Consultez vos e-mails ou appelez la boutique avant d’en envoyer une seconde.",
        reused: true,
      });
    }
    void day.refetch();
    void paymentOptions.refetch();
    setFailure({ title: "La commande n’a pas pu être envoyée", text: error.message });
  };

  const send = async () => {
    if (createOrder.isPending) return;
    setOutcome(null);
    if (blocked(1) || blocked(2) || blocked(3) || !choice) return;
    if (!accepted) {
      setAcceptError("Acceptez les conditions générales de vente pour commander");
      return focusError();
    }
    setFailure(null);
    setPriceChange(null);
    setSlow(false);
    const order: CreateOrderDTO = {
      clientRequestId,
      customerName: draft.name.trim(),
      customerEmail: draft.email.trim(),
      customerPhone: draft.phone.trim(),
      paymentChoice: choice,
      isGift: Boolean(draft.isGift),
      ...(draft.isGift && {
        recipientName: draft.recipientName.trim(),
        cardMessage: draft.cardMessage.trim() || undefined,
        cardAnonymous: draft.cardAnonymous,
      }),
      ...(giftDelivery(draft) && { recipientPhone: draft.recipientPhone.trim() }),
      deliveryType: draft.deliveryType,
      ...(delivery ? { deliveryAddress: draft.address.trim(), deliveryZone: draft.deliveryZone } : { shop: draft.shop }),
      deliveryDate: draft.date,
      slotId: draft.slotId,
      deliveryNotes: draft.deliveryNotes.trim() || undefined,
      // La validation de l’étape 2 a déjà refusé des frais inconnus
      expectedTotal: total ?? state.total,
      items: state.items.map((item) => ({
        productType: "BOUQUET",
        bouquetId: item.bouquetId,
        bouquetName: item.name,
        bouquetImage: item.imageUrl,
        quantity: item.quantity,
        unitPrice: Number(item.price),
      })),
    };

    // Ce qui part : la saisie peut changer pendant l’attente
    const sentOrder = {
      total: total ?? state.total,
      when: `${longDate(draft.date)}, ${slotLabel}`,
      clientRequestId: order.clientRequestId,
      email: order.customerEmail!,
    };
    try {
      const created = await createOrder.mutateAsync(order);
      setPlaced(true);
      store(null);
      clearCart();
      router.push(trackingPath(created.orderNumber, created.verificationToken));
    } catch (caught) {
      const error = caught instanceof ApiError ? caught : new ApiError(0, ["Erreur de connexion au serveur"], "Network Error");
      // Sans réponse, la commande existe peut-être : on vérifie avant de renvoyer.
      // La boutique fermée aux commandes a répondu, elle : rien n’est enregistré.
      if (error.code !== "ORDERING_DISABLED" && (error.statusCode === 0 || error.statusCode >= 500)) {
        return setOutcome({ kind: "lost", ...sentOrder });
      }
      await retype(error);
      window.scrollTo(0, 0);
    }
  };

  const check = async () => {
    if (outcome?.kind !== "lost" || outcome.checking) return;
    setOutcome({ ...outcome, checking: true, failure: undefined });
    try {
      const found = await ordersService.lookup(outcome.clientRequestId, outcome.email);
      if (!found) return setOutcome({ ...outcome, kind: "absent" });
      setPlaced(true);
      store(null);
      clearCart();
      setOutcome({ ...outcome, kind: "found", total: found.finalAmount, orderNumber: found.orderNumber, token: found.verificationToken });
    } catch (error) {
      setOutcome({ ...outcome, checking: false, failure: checkFailure(error instanceof ApiError ? error.statusCode : 0) });
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (step === 4) return void send();
    if (blocked(step) || (step === 2 && slotGone())) return;
    // Le moyen affiché devient un choix : s'il disparaît ensuite, le client le saura
    if (step === 3 && choice) update({ paymentChoice: choice });
    go((step + 1) as Step);
  };

  const reset = (keep: Draft) => {
    setDraft(keep);
    setClientRequestId(crypto.randomUUID());
    setErrors({});
    setAccepted(false);
    setPriceChange(null);
    setLostSlot("");
  };

  if (outcome) {
    return (
      <Shell>
        <SendOutcome
          outcome={outcome}
          phone={shopInfo.phone}
          onCheck={() => void check()}
          onResend={() => void send()}
          onReview={() => setOutcome(null)}
          onTrack={() => { if (outcome.kind === "found") router.push(trackingPath(outcome.orderNumber, outcome.token)); }}
        />
      </Shell>
    );
  }

  if (placed) {
    return <Shell><p role="status">Commande envoyée. Ouverture du suivi…</p></Shell>;
  }

  if (state.items.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-center">
          <h1 className="font-heading mb-4 text-3xl font-semibold text-gray-900">Votre panier est vide</h1>
          <p className="mb-8 text-gray-600">Ajoutez des bouquets avant de passer commande</p>
          <Button asChild>
            <Link href="/bouquets">Découvrir nos bouquets</Link>
          </Button>
        </div>
      </div>
    );
  }

  const priceLines: PriceLine[] = priceChange
    ? [
        ...state.items.filter((item) => priceChange.prices[item.bouquetId] !== item.price)
          .map((item) => ({ label: item.name, before: priceChange.prices[item.bouquetId], after: item.price })),
        ...(fee.kind === "zone" && fee.price !== priceChange.fee ? [{ label: `Livraison à ${fee.zone}`, before: priceChange.fee, after: fee.price }] : []),
      ]
    : [];
  const sendLabel = priceChange ? "Accepter et envoyer" : "Envoyer la commande";

  return (
    <Shell wide>
      <div className="justify-center lg:grid lg:grid-cols-[minmax(0,36rem)_22rem] lg:items-start lg:gap-10">
      <div>
      {step === 1
        ? <Link href="/panier" className={BACK}><ArrowLeft aria-hidden className="size-4" />Retour au panier</Link>
        : <button type="button" className={cn(BACK, "cursor-pointer")} onClick={() => go((step - 1) as Step)}><ArrowLeft aria-hidden className="size-4" />Retour</button>}
      <StepProgress step={step} />
      <h1 ref={heading} tabIndex={-1} className="font-heading mb-5 text-3xl font-semibold text-brand-dark outline-none">
        {step === 4 ? "Vérifiez avant d’envoyer" : STEP_TITLES[step - 1]}
      </h1>

      {resumed && (
        <div role="status" className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-soft p-3 text-sm">
          <span>Nous avons repris votre commande où vous l’aviez laissée.</span>
          <button type="button" className="min-h-11 px-2 text-brand-dark underline" onClick={() => { reset(EMPTY_DRAFT); setResumed(false); setStep(1); }}>
            Tout effacer
          </button>
        </div>
      )}
      {failure && (
        <div className="mb-5">
          <Alert title={failure.title}>
            <p>{failure.text}</p>
            {failure.reused && (
              <button type="button" className="mt-2 min-h-11 text-brand-dark underline" onClick={() => { reset(draft); setFailure(null); }}>
                Préparer une nouvelle commande
              </button>
            )}
          </Alert>
        </div>
      )}

      {lostSlot && step === 2 && (
        <div className="mb-5">
          <Warning title="Choisissez à nouveau un créneau"><p>{lostSlot} {kept(draft)}</p></Warning>
        </div>
      )}
      {priceChange && step === 4 && (
        <div className="mb-5"><PriceChanged lines={priceLines} previousTotal={priceChange.previousTotal} total={total} /></div>
      )}

      {/* La barre du bas ne doit pas recouvrir le champ qui a le focus */}
      <form ref={form} noValidate onSubmit={submit} className="[&_input]:scroll-mb-44 [&_select]:scroll-mb-44 [&_textarea]:scroll-mb-44">
        {step === 1 && <RecipientStep draft={draft} errors={errors} update={update} />}
        {step === 2 && <WhenWhereStep draft={draft} errors={errors} update={update} zones={zones.data ?? []} zonesFailed={zones.isError} shops={shops} quantity={quantity} bouquetIds={bouquetIds} fee={fee} total={total} />}
        {step === 3 && <ContactStep draft={draft} errors={errors} update={update} choices={choices} choice={choice} options={paymentOptions.data} failed={paymentOptions.isError} />}
        {step === 3 && errors.paymentChoice && <p className="mt-2 text-sm text-red-700">{errors.paymentChoice}</p>}
        {step === 4 && (
          <ReviewStep
            draft={draft}
            items={state.items}
            fee={fee}
            choice={choice}
            shops={shops}
            slotLabel={slotLabel}
            options={paymentOptions.data}
            accepted={accepted}
            acceptError={acceptError}
            onAccept={(value) => { setAccepted(value); setAcceptError(""); }}
            onEdit={go}
          />
        )}

        {createOrder.isPending && slow && (
          <div className="mt-5">
            <Warning title="La réponse prend plus de temps que prévu">
              <p>Gardez cette page ouverte. Votre commande est en cours d’envoi, ne la renvoyez pas.</p>
            </Warning>
          </div>
        )}

        <div className="sticky bottom-0 z-10 -mx-4 mt-8 border-t border-border bg-background px-4 py-3 lg:static lg:mx-0 lg:border-0 lg:p-0">
          <p className="mb-2 flex flex-wrap items-baseline gap-x-2 lg:hidden">
            <span className="font-bold">{total === null ? "Sous-total" : "Total"}</span>
            <span className="text-sm text-muted-foreground">{totalNote(fee, total)}</span>
            <span className="ml-auto text-xl font-bold whitespace-nowrap text-brand-dark">{formatPrice(total ?? state.total)}</span>
          </p>
          {/* Une clé par étape : le clic qui ouvre la dernière ne l'envoie pas */}
          <Button key={step} type="submit" disabled={createOrder.isPending} className="w-full lg:w-auto lg:min-w-64">
            {step < 4 ? "Continuer" : createOrder.isPending ? "Envoi en cours…" : sendLabel}
          </Button>
        </div>
      </form>
      </div>
      <aside className="sticky top-4 hidden lg:block">
        <OrderCard items={state.items} fee={fee} />
      </aside>
      </div>
    </Shell>
  );
}
