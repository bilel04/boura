"use client";

import { useOrderByNumberWithToken } from "@/hooks/use-orders";
import { DeliveryType, OrderStatus, PaymentStatus } from "@/lib/api/types";
import { formatDate, formatPrice } from "@/lib/format";
import { AlertCircle, CheckCircle, Clock, FileEdit, XCircle } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { OrderTimeline } from "@/components/order/order-timeline";
import { PaymentPanel } from "@/components/order/payment-panel";
import { usePaymentInfo } from "@/hooks/use-payment-info";
import { useShopInfo } from "@/hooks/use-shop-info";
import { phoneHref } from "@/lib/site";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { readTrackingToken, trackingPath } from "@/lib/tracking-link";
import { PageShell } from "@/components/ui/page-shell";
import { Container } from "@/components/ui/container";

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

  const {
    data: order,
    isLoading,
    isError,
  } = useOrderByNumberWithToken(orderNumber, token || "");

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

  if (!token || isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-brand border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Vérification de votre commande...</p>
        </div>
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="max-w-md text-center">
          <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            Accès refusé
          </h1>
          <p className="text-gray-600 mb-6">
            Le lien de confirmation est invalide ou a expiré.
          </p>
          <Link
            href={`/order-verify?orderNumber=${orderNumber}`}
            className="inline-block bg-brand text-white px-6 py-3 rounded-lg font-semibold hover:bg-brand-dark transition"
          >
            Vérifier avec votre email
          </Link>
        </div>
      </div>
    );
  }
  const isCancelled = order.status === OrderStatus.CANCELLED;
  const isDraft = order.status === OrderStatus.DRAFT;
  const delivery = order.deliveryType === DeliveryType.LIVRAISON;
  const awaiting = order.status === OrderStatus.AWAITING_PAYMENT;
  const title = isCancelled
    ? "Commande annulée"
    : isDraft
      ? "Commande en brouillon"
      : awaiting
        ? "En attente de votre paiement"
        : order.status === OrderStatus.DELIVERED
          ? delivery ? "Commande livrée" : "Commande retirée"
          : order.status === OrderStatus.PENDING ? "Merci pour votre commande !" : "Commande confirmée";
  const lead = isCancelled
    ? "Cette commande a été annulée. Contactez-nous si vous avez des questions."
    : isDraft
      ? "Cette commande est en cours de traitement. Nous vous contacterons prochainement."
      : awaiting
        ? "Votre créneau est réservé jusqu’à l’échéance."
        : order.status === OrderStatus.DELIVERED
          ? "Merci, et à bientôt chez Boura."
          : paid ? "Votre paiement est reçu." : "Votre commande a été enregistrée.";
  const Icon = isCancelled ? XCircle : isDraft ? FileEdit : awaiting ? Clock : CheckCircle;

  return (
    <PageShell>
      <Container className="max-w-2xl">
        <div className="mb-6 text-center">
          <Icon aria-hidden className={`mx-auto mb-3 size-12 ${isCancelled ? "text-red-700" : "text-brand"}`} />
          <h1 className="font-heading text-3xl font-semibold text-brand-dark">{title}</h1>
          <p className="mt-2 text-muted-foreground">{lead}</p>
          <p className="mt-3 text-sm text-subtle">Numéro de commande</p>
          <p className="font-semibold">{order.orderNumber}</p>
        </div>

        {awaiting && payment.data && (
          <PaymentPanel
            orderNumber={order.orderNumber}
            token={token}
            info={payment.data}
            paid={order.paidAmount}
            total={order.finalAmount}
            shopAddress={shopAddress}
          />
        )}
        {awaiting && payment.isError && (
          <p role="alert" className="mb-6 text-red-700">Les consignes de paiement ne se chargent pas. Actualisez la page ou appelez la boutique.</p>
        )}

        {!isCancelled && !isDraft && (
          <div className="mb-6">
            <OrderTimeline status={order.status} prepaid={prepaid} deliveryType={order.deliveryType} />
          </div>
        )}

        <div className="mb-6 rounded-lg border border-border bg-surface p-4">
          <h2 className="font-semibold">{delivery ? "Livraison" : "Retrait en magasin"}</h2>
          <p className="first-letter:uppercase">
            {formatDate(order.deliveryDate)}
            {order.slotStart && order.slotEnd
              ? `, de ${order.slotStart} à ${order.slotEnd}`
              : ` à ${order.deliveryTime || "heure à confirmer"}`}
          </p>
          <p className="whitespace-pre-line">
            {delivery ? order.deliveryAddress : shopAddress}
          </p>
          {order.isGift && order.recipientName && <p>Pour {order.recipientName}</p>}
          {order.cardMessage && <p>Carte : « {order.cardMessage} »</p>}
          {order.deliveryNotes && <p>{order.deliveryNotes}</p>}
          <h2 className="mt-3 font-semibold">Vos coordonnées</h2>
          <p className="break-words">{order.customerName} · {order.customerEmail} · {order.customerPhone}</p>
        </div>

        {order.handedOver && (
          <div className="mb-6 rounded-lg border border-border bg-surface p-4">
            <h2 className="font-semibold">Remise</h2>
            <p className="break-words">Remis à {order.handedOver.to}</p>
            <p className="first-letter:uppercase">
              {handoverDay.format(new Date(order.handedOver.at))} à {handoverTime.format(new Date(order.handedOver.at))}
            </p>
          </div>
        )}

        {(Boolean(order.refunds?.length) || order.refundDue) && (
          <div className="mb-6 rounded-lg border border-border bg-surface p-4">
            <h2 className="font-semibold">Remboursement</h2>
            {order.refunds?.map((refund) => (
              <p key={refund.at}>{formatPrice(refund.amount)} rendus le {handoverDay.format(new Date(refund.at))}</p>
            ))}
            {order.refundDue && <p>La boutique doit encore vous rembourser : elle vous appelle.</p>}
          </div>
        )}

        {/* Order Items */}
        <div className="bg-white rounded-lg shadow-sm p-6 md:p-8 mb-6">
          <h2 className="text-xl font-bold text-gray-900 mb-6">
            Articles commandés
          </h2>

          <div className="space-y-4">
            {order.items.map((item) => (
              <div
                key={item.id}
                // Sous 640 px, le total passe sous l'image : le nom garde sa largeur
                className="grid grid-cols-[5rem_minmax(0,1fr)] items-start gap-x-4 gap-y-2 py-3 border-b border-current last:border-0 sm:grid-cols-[5rem_minmax(0,1fr)_auto]"
              >
                <div className="relative w-20 h-20 rounded-lg overflow-hidden bg-gray-100">
                  {item.bouquetImage ? (
                    <Image
                      src={item.bouquetImage}
                      alt={item.bouquetName}
                      fill
                      className="object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-2xl">
                      🌸
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-gray-900 wrap-break-word mb-1">
                    Bouquet: {item.bouquetName}
                  </p>
                  <p className="text-sm text-gray-600">
                    Prix unitaire : <span className="whitespace-nowrap">{formatPrice(item.unitPrice)}</span>
                  </p>
                  <p className="text-sm text-gray-600">
                    Quantité: {item.quantity}
                  </p>
                </div>

                {/* Prix total */}
                <p className="col-span-2 flex items-baseline justify-between gap-4 sm:col-span-1 sm:justify-end">
                  <span className="text-sm text-gray-600 sm:sr-only">Total</span>
                  <span className="font-bold text-gray-900 text-lg whitespace-nowrap">
                    {formatPrice(item.unitPrice * item.quantity)}
                  </span>
                </p>
              </div>
            ))}
          </div>

          <div className="mt-6 pt-6 border-t border-current space-y-2">
            <div className="flex flex-wrap justify-between gap-x-4 text-sm">
              <span className="text-gray-600">Sous-total</span>
              <span className="font-semibold whitespace-nowrap">
                {formatPrice(order.totalAmount - order.deliveryPrice)}
              </span>
            </div>
            <div className="flex flex-wrap justify-between gap-x-4 text-sm">
              <span className="text-gray-600">Frais de livraison</span>
              <span className="font-semibold whitespace-nowrap">
                {order.deliveryPrice > 0
                  ? `${formatPrice(order.deliveryPrice)}`
                  : "Gratuite"}
              </span>
            </div>
            <div className="flex flex-wrap justify-between items-baseline gap-x-4 pt-2 border-t border-current">
              <span className="text-lg font-bold text-gray-900">Total</span>
              <span className="text-2xl font-bold text-gold whitespace-nowrap">
                {formatPrice(order.finalAmount)}
              </span>
            </div>
          </div>
        </div>

        <p className="mb-6 text-center">
          <a href={phoneHref(shopInfo.phone)} className="text-brand-dark underline">Appeler la boutique · {shopInfo.phone}</a>
        </p>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-4">
          <Link
            href="/"
            className="flex-1 text-center px-6 py-3 bg-brand text-white rounded-lg font-semibold hover:bg-brand-dark transition"
          >
            Retour à l&apos;accueil
          </Link>
          <Link
            href="/bouquets"
            className="flex-1 text-center px-6 py-3 border-2 border-brand text-brand rounded-lg font-semibold hover:bg-brand hover:text-white transition"
          >
            Continuer mes achats
          </Link>
        </div>
      </Container>
    </PageShell>
  );
}
