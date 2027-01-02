"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";

import { Alert, STEP_TITLES, StepProgress } from "@/components/checkout/fields";
import { ContactStep, RecipientStep, ReviewStep, WhenWhereStep, type ShopChoice } from "@/components/checkout/steps";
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
import type { CreateOrderDTO } from "@/lib/api/types";
import {
  EMPTY_DRAFT, giftDelivery, loadSaved, newSaved, paymentChoices, store, validate,
  type Draft, type Errors, type Step,
} from "@/lib/checkout/draft";
import { deliveryFee, totalOf } from "@/lib/checkout/price";
import { formatPrice } from "@/lib/format";
import { trackingPath } from "@/lib/tracking-link";

interface Failure {
  title: string;
  text: string;
  /** La boutique a déjà reçu une commande sous cet identifiant. */
  reused?: boolean;
}

const Shell = ({ children }: { readonly children: ReactNode }) => (
  <PageShell>
    <Container className="max-w-xl">{children}</Container>
  </PageShell>
);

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

  const update = (patch: Partial<Draft>) => {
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
      try {
        const bouquets = await Promise.all(state.items.map((item) => bouquetsService.getBouquetBySlug(item.slug)));
        updatePrices(Object.fromEntries(bouquets.map((bouquet, index) => {
          const price = bouquet.effectivePrice ?? bouquet.price;
          if (price == null) throw new Error("Prix indisponible");
          return [state.items[index].bouquetId, price];
        })));
        await zones.refetch();
      } catch {
        return setFailure({ title: "Le prix a changé", text: "Impossible d’actualiser le panier. Réessayez dans un instant." });
      }
      return setFailure({ title: "Le prix a changé", text: "Vérifiez le nouveau total avant d’envoyer." });
    }
    if (error.code === "SLOT_FULL" || error.code === "SLOT_UNAVAILABLE" || error.code === "SLOT_TOO_SOON_TO_PREPAY") {
      update({ slotId: "" });
      setStep(2);
      void day.refetch();
      return setFailure(
        error.code === "SLOT_FULL"
          ? { title: `Le créneau ${slot ? `${slot.startTime} – ${slot.endTime} ` : ""}vient de se remplir`, text: "Choisissez-en un autre. Le reste de votre saisie est gardé." }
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
    setFailure({
      title: "La commande n’a pas pu être envoyée",
      text: error.statusCode === 0 || error.statusCode >= 500
        ? "Vérifiez votre connexion puis réessayez. Un nouvel envoi ne crée pas de seconde commande."
        : error.message,
    });
  };

  const send = async () => {
    if (createOrder.isPending) return;
    if (blocked(1) || blocked(2) || blocked(3) || !choice) return;
    if (!accepted) {
      setAcceptError("Acceptez les conditions générales de vente pour commander");
      return focusError();
    }
    setFailure(null);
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

    try {
      const created = await createOrder.mutateAsync(order);
      setPlaced(true);
      store(null);
      clearCart();
      router.push(trackingPath(created.orderNumber, created.verificationToken));
    } catch (error) {
      await retype(error instanceof ApiError ? error : new ApiError(0, ["Erreur de connexion au serveur"], "Network Error"));
      window.scrollTo(0, 0);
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
  };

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

  return (
    <Shell>
      <StepProgress step={step} />
      <p className="mb-4 text-sm">{quantity} bouquet{quantity > 1 ? "s" : ""} · {formatPrice(total ?? state.total)}{total === null && " + livraison"}</p>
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

      <form ref={form} noValidate onSubmit={submit}>
        {step === 1 && <RecipientStep draft={draft} errors={errors} update={update} />}
        {step === 2 && <WhenWhereStep draft={draft} errors={errors} update={update} zones={zones.data ?? []} zonesFailed={zones.isError} shops={shops} quantity={quantity} bouquetIds={bouquetIds} />}
        {step === 3 && <ContactStep draft={draft} errors={errors} update={update} choices={choices} choice={choice} options={paymentOptions.data} failed={paymentOptions.isError} />}
        {step === 3 && errors.paymentChoice && <p className="mt-2 text-sm text-red-700">{errors.paymentChoice}</p>}
        {step === 4 && (
          <ReviewStep
            draft={draft}
            items={state.items}
            fee={fee}
            choice={choice}
            shops={shops}
            slotLabel={slot ? `${slot.startTime} – ${slot.endTime}` : ""}
            options={paymentOptions.data}
            accepted={accepted}
            acceptError={acceptError}
            onAccept={(value) => { setAccepted(value); setAcceptError(""); }}
            onEdit={go}
          />
        )}

        <div className="mt-8 grid gap-3">
          {/* Une clé par étape : le clic qui ouvre la dernière ne l'envoie pas */}
          <Button key={step} type="submit" disabled={createOrder.isPending}>
            {step < 4 ? "Continuer" : createOrder.isPending ? "Envoi en cours…" : "Envoyer la commande"}
          </Button>
          {step > 1 && (
            <Button key="back" type="button" variant="secondary" onClick={() => go((step - 1) as Step)}>Retour</Button>
          )}
        </div>
      </form>
    </Shell>
  );
}
