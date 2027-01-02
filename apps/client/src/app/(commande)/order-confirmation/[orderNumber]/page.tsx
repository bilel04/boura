"use client";

import { OrderTotals } from "@/components/checkout/order-totals";
import { useOrderByNumberWithToken } from "@/hooks/use-orders";
import { DeliveryType, OrderStatus, PaymentStatus } from "@/lib/api/types";
import { formatDate, formatHour, formatPrice } from "@/lib/format";
import { TriangleAlert } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { OrderTimeline } from "@/components/order/order-timeline";
import { PaymentCard } from "@/components/order/payment-card";
import { RecipientMessage } from "@/components/order/recipient-message";
import { CallShop, TrackingProblem, type Problem } from "@/components/order/tracking-problem";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import { ORDERING_ENABLED } from "@/lib/features";
import { PaymentPanel } from "@/components/order/payment-panel";
import { usePaymentInfo } from "@/hooks/use-payment-info";
import { useShopInfo } from "@/hooks/use-shop-info";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { readTrackingToken, trackingPath } from "@/lib/tracking-link";
import { PageShell } from "@/components/ui/page-shell";
import { Container } from "@/components/ui/container";

/** Seul un refus de l'API met le lien en cause ; le reste est une panne. */
function problemOf(error: unknown): Problem {
  const status = error instanceof ApiError ? error.statusCode : 0;
  if (status === 0) return navigator.onLine ? "service" : "offline";
  return status >= 500 || status === 429 ? "service" : "link";
}

// L'heure de la boutique, quel que soit le fuseau du visiteur
const handoverDay = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Tunis", weekday: "long", day: "numeric", month: "long" });
const handoverTime = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Tunis", hour: "2-digit", minute: "2-digit" });

export default function OrderConfirmationPage() {
  const params = useParams();
  const router = useRouter();
  const orderNumber = params.orderNumber as string;
  // Le fragment n'existe que dans le navigateur, et l'adresse n'est à jour qu'après le rendu
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    let known: string | null = null;
    const read = () => {
      const value = readTrackingToken(window.location);
      // Une ancre de la page (« Aller au contenu ») remplace le fragment : le jeton revient
      if (!value && known) {
        window.history.replaceState(window.history.state, "", trackingPath(orderNumber, known));
        return;
      }
      if (!value) {
        // Proposer de vérifier avec email
        router.push(`/order-verify?orderNumber=${orderNumber}`);
        return;
      }
      known = value;
      setToken(value);
      // Un ancien lien passe au nouveau format, pour ne plus être renvoyé au serveur
      if (window.location.search) {
        window.history.replaceState(window.history.state, "", trackingPath(orderNumber, value));
      }
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [orderNumber, router]);

  const { data: order, error, isLoading, fetchStatus, refetch } = useOrderByNumberWithToken(orderNumber, token || "");

  useEffect(() => {
    // Scroll to top
    window.scrollTo(0, 0);
  }, []);

  const shopInfo = useShopInfo();
  const prepaid = Boolean(order?.paymentChoice && order.paymentChoice !== "CASH");
  const paid = order?.paymentStatus === PaymentStatus.PAID;
  // L'état du paiement suit celui de la commande : relu quand elle change
  const payment = usePaymentInfo(orderNumber, token || "", order?.status === OrderStatus.AWAITING_PAYMENT && prepaid);
  const shopAddress = order?.shop === "HOUMT_SOUK"
    ? shopInfo.houmtSoukAddress || "Boura Houmt Souk. Appelez la boutique pour l’adresse."
    : shopInfo.address;

  const problem = error ? problemOf(error) : null;
  // Hors ligne, la lecture attend le réseau sans échouer
  const waiting = !order && fetchStatus === "paused";

  if (token && (problem === "link" || (!order && (problem || waiting)))) {
    return (
      <PageShell>
        <Container className="max-w-xl py-6 lg:py-10">
          <TrackingProblem kind={waiting ? "offline" : problem!} orderNumber={orderNumber} phone={shopInfo.phone} onRetry={() => refetch()} />
        </Container>
      </PageShell>
    );
  }

  if (!token || isLoading || !order) {
    return (
      <PageShell>
        <div role="status" className="py-24 text-center">
          <div aria-hidden className="mx-auto mb-4 size-12 animate-spin rounded-full border-4 border-brand border-t-transparent motion-reduce:animate-none" />
          <p className="text-muted-foreground">Vérification de votre commande…</p>
        </div>
      </PageShell>
    );
  }

  const isCancelled = order.status === OrderStatus.CANCELLED;
  const isDraft = order.status === OrderStatus.DRAFT;
  const delivery = order.deliveryType === DeliveryType.LIVRAISON;
  const awaiting = order.status === OrderStatus.AWAITING_PAYMENT;
  const pending = order.status === OrderStatus.PENDING;
  const delivered = order.status === OrderStatus.DELIVERED;
  const refunded = order.paymentStatus === PaymentStatus.REFUNDED;
  // Soldée ou remboursée : plus aucune consigne, même si la commande n’a pas encore avancé
  const due = awaiting && !paid && !refunded;
  const justPaid = paid && (awaiting || pending);
  const title = isCancelled
    ? "Commande annulée"
    : isDraft
      ? "Commande en brouillon"
      : delivered
        ? delivery ? "Commande livrée" : "Commande retirée"
        : justPaid ? "Paiement reçu en entier"
          : awaiting || pending ? "Commande enregistrée" : "Commande confirmée";
  const lead = isCancelled
    ? "Cette commande a été annulée. Contactez-nous si vous avez des questions."
    : isDraft
      ? "Cette commande est en cours de traitement. Nous vous contacterons prochainement."
      : delivered
        ? "Merci, et à bientôt chez Boura."
        : justPaid ? "La boutique confirme votre commande et vous écrit."
          : order.depositAmount > 0 && !paid && !refunded ? "La boutique a reçu votre acompte."
            : due
              ? order.paidAmount > 0 ? "La boutique a reçu une partie du paiement." : "Votre créneau est réservé. Le paiement n’est pas encore reçu."
              : pending && !prepaid ? `La boutique vous confirme la commande. Vous payez ${delivery ? "à la livraison" : "au retrait"}.`
                : paid ? "Votre paiement est reçu." : "Votre commande est enregistrée.";
  const slot = order.slotStart && order.slotEnd ? { from: formatHour(order.slotStart), to: formatHour(order.slotEnd) } : null;
  const day = formatDate(order.deliveryDate, "EEEE d MMMM");
  const card = "rounded-lg border border-border bg-surface p-4";
  const sectionTitle = "font-heading text-xl font-semibold text-brand-dark";

  return (
    <PageShell>
      <Container className="max-w-xl py-6 lg:max-w-6xl lg:py-10">
        <header className="mb-6 space-y-2">
          <h1 className="font-heading text-3xl font-semibold text-balance text-brand-dark lg:text-4xl">{title}</h1>
          <p className="text-muted-foreground">{lead}</p>
          <p className="text-sm">Numéro <strong className="text-base whitespace-nowrap">{order.orderNumber}</strong></p>
        </header>

        {problem && (
          <div role="alert" className="mb-6 flex flex-wrap items-center gap-x-4 rounded-lg border border-amber-700 bg-surface p-4">
            <p>Ce suivi n’a pas pu être actualisé. Voici le dernier état reçu.</p>
            <Button type="button" variant="secondary" onClick={() => refetch()}>Réessayer</Button>
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0 space-y-6">
            {!isCancelled && !isDraft && (
              <PaymentCard order={order} prepaid={prepaid}>
                {due && payment.data && (
                  <PaymentPanel
                    orderNumber={order.orderNumber}
                    token={token}
                    info={payment.data}
                    paid={order.paidAmount}
                    shopAddress={shopAddress}
                  />
                )}
                {/* Le compteur d’erreurs tient pendant le nouvel essai : l’encadré et le focus restent */}
                {due && !payment.data && payment.errorUpdateCount > 0 && (
                  <div role="alert" className="space-y-2 rounded-lg border border-amber-700 p-3">
                    <p className="flex gap-2 font-semibold"><TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-amber-800" />Les consignes de paiement ne se chargent pas</p>
                    <p className="text-sm">Votre commande reste enregistrée et votre créneau réservé.</p>
                    <div className="flex flex-wrap items-center gap-x-4">
                      <Button type="button" variant="secondary" aria-disabled={payment.isFetching} onClick={() => { if (!payment.isFetching) payment.refetch(); }}>
                        {payment.isFetching ? "Nouvel essai…" : "Réessayer"}
                      </Button>
                      <CallShop phone={shopInfo.phone} />
                    </div>
                  </div>
                )}
              </PaymentCard>
            )}

            {!isCancelled && !isDraft && (
              <section>
                <h2 className={`${sectionTitle} mb-3`}>Avancement</h2>
                <OrderTimeline
                  status={order.status}
                  prepaid={prepaid}
                  deliveryType={order.deliveryType}
                  paymentNote={order.paidAmount > 0 ? "En partie reçu" : "Attendu"}
                />
              </section>
            )}

            <section className={`${card} space-y-1`}>
              <h2 className={sectionTitle}>{delivery ? "Livraison" : "Retrait en boutique"}</h2>
              <p className="font-semibold first-letter:uppercase">
                {day}{slot ? `, ${slot.from} – ${slot.to}` : `, ${order.deliveryTime || "heure à confirmer"}`}
              </p>
              <p className="whitespace-pre-line wrap-break-word">
                {delivery ? [order.deliveryZone, order.deliveryAddress].filter(Boolean).join(" · ") : shopAddress}
              </p>
              {order.isGift && order.recipientName && <p className="wrap-break-word">Pour {order.recipientName}</p>}
              {order.cardMessage && <p className="wrap-break-word">Carte : « {order.cardMessage} »</p>}
              {order.deliveryNotes && <p className="wrap-break-word">{order.deliveryNotes}</p>}
              <h3 className="pt-2 font-semibold">Vos coordonnées</h3>
              <p className="wrap-break-word">{order.customerName} · {order.customerEmail} · {order.customerPhone}</p>
            </section>

            {order.handedOver && (
              <section className={card}>
                <h2 className={sectionTitle}>Remise</h2>
                <p className="wrap-break-word">Remis à {order.handedOver.to}</p>
                <p className="first-letter:uppercase">
                  {handoverDay.format(new Date(order.handedOver.at))} à {handoverTime.format(new Date(order.handedOver.at))}
                </p>
              </section>
            )}

            {(Boolean(order.refunds?.length) || order.refundDue) && (
              <section className={card}>
                <h2 className={sectionTitle}>Remboursement</h2>
                {order.refunds?.map((refund) => (
                  <p key={refund.at}>{formatPrice(refund.amount)} rendus le {handoverDay.format(new Date(refund.at))}</p>
                ))}
                {order.refundDue && <p>La boutique doit encore vous rembourser : elle vous appelle.</p>}
              </section>
            )}
          </div>

          <section className={`${card} min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1`}>
            <h2 className={`${sectionTitle} mb-3`}>Votre commande</h2>
            <ul className="mb-4 space-y-3">
              {order.items.map((item) => (
                <li key={item.id} className="flex flex-wrap items-start gap-3">
                  {item.bouquetImage && (
                    <span className="relative size-12 shrink-0 overflow-hidden rounded-md bg-soft">
                      <Image src={item.bouquetImage} alt="" fill sizes="48px" className="object-cover" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1 wrap-break-word">
                    {item.bouquetName} × {item.quantity}
                    {item.quantity > 1 && <span className="block text-sm text-subtle">Prix unitaire : <span className="whitespace-nowrap">{formatPrice(item.unitPrice)}</span></span>}
                  </span>
                  <span className="ml-auto whitespace-nowrap">{formatPrice(item.unitPrice * item.quantity)}</span>
                </li>
              ))}
            </ul>
            <div className="border-t border-border pt-3">
              <OrderTotals
                subtotal={order.totalAmount - order.deliveryPrice}
                fee={delivery ? { kind: "zone", zone: order.deliveryZone ?? "votre adresse", price: order.deliveryPrice } : { kind: "pickup" }}
                total={order.finalAmount}
              />
            </div>
          </section>

          <div className="min-w-0 space-y-6 lg:col-start-1">
            {delivery && order.isGift && order.recipientName && !isCancelled && !isDraft && !delivered && (
              <RecipientMessage
                name={order.recipientName}
                when={slot ? `${day}, entre ${slot.from} et ${slot.to}` : day}
                place={order.deliveryZone}
                phone={shopInfo.phone}
              />
            )}
            <div className="flex flex-wrap items-center gap-x-6">
              <CallShop phone={shopInfo.phone} />
              <Link href="/bouquets" className="inline-flex min-h-11 items-center text-brand-dark underline">
                {ORDERING_ENABLED ? "Continuer mes achats" : "Voir les bouquets"}
              </Link>
              <Link href="/" className="inline-flex min-h-11 items-center text-brand-dark underline">Retour à l’accueil</Link>
            </div>
          </div>
        </div>
      </Container>
    </PageShell>
  );
}
