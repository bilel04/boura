"use client";

import { useOrderByNumberWithToken } from "@/hooks/use-orders";
import { DeliveryType, OrderStatus, PaymentStatus } from "@/lib/api/types";
import { formatDate, formatPrice } from "@/lib/format";
import {
  AlertCircle,
  CheckCircle,
  CreditCard,
  FileEdit,
  Mail,
  Package,
  Phone,
  Truck,
  XCircle,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { OrderTimeline } from "@/components/order/order-timeline";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { readTrackingToken, trackingPath } from "@/lib/tracking-link";
import { PageShell } from "@/components/ui/page-shell";
import { Container } from "@/components/ui/container";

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


  const orderHeader = isCancelled ? (
    <div className="bg-white rounded-lg shadow-sm p-8 mb-6 text-center">
      <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
      <h1
        className="text-3xl font-bold text-gray-900 mb-2 font-heading"
      >
        Commande annulée
      </h1>
      <p className="text-gray-600 mb-4">
        Cette commande a été annulée. Contactez-nous si vous avez des questions.
      </p>
      <div className="inline-block bg-gray-100 px-4 py-2 rounded-lg">
        <p className="text-sm text-gray-600">Numéro de commande</p>
        <p className="text-xl font-bold text-gray-500">{order.orderNumber}</p>
      </div>
    </div>
  ) : isDraft ? (
    <div className="bg-white rounded-lg shadow-sm p-8 mb-6 text-center">
      <FileEdit className="w-16 h-16 text-gray-400 mx-auto mb-4" />
      <h1
        className="text-3xl font-bold text-gray-900 mb-2 font-heading"
      >
        Commande en brouillon
      </h1>
      <p className="text-gray-600 mb-4">
        Cette commande est en cours de traitement. Nous vous contacterons prochainement.
      </p>
      <div className="inline-block bg-gray-100 px-4 py-2 rounded-lg">
        <p className="text-sm text-gray-600">Numéro de commande</p>
        <p className="text-xl font-bold text-brand">{order.orderNumber}</p>
      </div>
    </div>
  ) : (
    <div className="bg-white rounded-lg shadow-sm p-8 mb-6 text-center">
      <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
      <h1
        className="text-3xl font-bold text-gray-900 mb-2 font-heading"
      >
        Merci pour votre commande !
      </h1>
      <p className="text-gray-600 mb-4">
        Votre commande a été enregistrée avec succès.
      </p>
      <div className="inline-block bg-gray-100 px-4 py-2 rounded-lg">
        <p className="text-sm text-gray-600">Numéro de commande</p>
        <p className="text-xl font-bold text-brand">
          {order.orderNumber}
        </p>
      </div>
    </div>
  );

  return (
    <PageShell className="py-12">
      <Container className="max-w-4xl">
        {/* Header — adapté selon le statut */}
        {orderHeader}

        {/* Order Details */}
        <div className="bg-white rounded-lg shadow-sm p-6 md:p-8 mb-6">
          <h2 className="text-xl font-bold text-gray-900 mb-6">
            Détails de la commande
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Informations client */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Package className="w-5 h-5 text-brand" />
                <h3 className="font-semibold text-gray-900">
                  Informations client
                </h3>
              </div>
              <div className="space-y-1 text-sm text-gray-600">
                <p>{order.customerName}</p>
                <p className="flex items-center gap-1">
                  <Mail className="w-4 h-4" />
                  {order.customerEmail}
                </p>
                <p className="flex items-center gap-1">
                  <Phone className="w-4 h-4" />
                  {order.customerPhone}
                </p>
              </div>
            </div>

            {/* Adresse de livraison */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Truck className="w-5 h-5 text-brand" />
                <h3 className="font-semibold text-gray-900">
                  {order.deliveryType === DeliveryType.LIVRAISON
                    ? "Adresse de livraison"
                    : "Retrait en magasin"}
                </h3>
              </div>
              <div className="space-y-1 text-sm text-gray-600">
                {order.deliveryType === DeliveryType.LIVRAISON ? (
                  <p>{order.deliveryAddress}</p>
                ) : (
                  <p>Venez récupérer votre commande en magasin</p>
                )}
                <p className="font-semibold">
                  Date:{" "}
                  <b>
                    {formatDate(order.deliveryDate)}
                    {order.slotStart && order.slotEnd
                      ? `, de ${order.slotStart} à ${order.slotEnd}`
                      : ` à ${order.deliveryTime || "heure à confirmer"}`}
                  </b>
                </p>
              </div>
            </div>

            {/* Paiement */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <CreditCard className="w-5 h-5 text-brand" />
                <h3 className="font-semibold text-gray-900">
                  {order.paymentChoice && order.paymentChoice !== "CASH"
                    ? "Paiement d’avance"
                    : "Paiement en espèces"}
                </h3>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Statut:{" "}
                {order.paymentStatus === PaymentStatus.PENDING
                  ? "En attente"
                  : "Payé"}
              </p>
            </div>

            {/* Statut commande */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <CheckCircle className="w-5 h-5 text-brand" />
                <h3 className="font-semibold text-gray-900">
                  Statut de la commande
                </h3>
              </div>
              <OrderTimeline status={order.status} />
            </div>
          </div>

          {order.deliveryNotes && (
            <div className="mt-6 pt-6 border-t border-current">
              <h3 className="font-semibold text-gray-900 mb-2">Notes</h3>
              <p className="text-sm text-gray-600">{order.deliveryNotes}</p>
            </div>
          )}
        </div>

        {/* Order Items */}
        <div className="bg-white rounded-lg shadow-sm p-6 md:p-8 mb-6">
          <h2 className="text-xl font-bold text-gray-900 mb-6">
            Articles commandés
          </h2>

          <div className="space-y-4">
            {order.items.map((item) => (
              <div
                key={item.id}
                className="flex justify-between items-center py-3 border-b border-current last:border-0"
              >
                <div className="relative w-20 h-20 flex-shrink-0 rounded-lg overflow-hidden bg-gray-100">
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
                <div className="flex-1 min-w-0 px-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-semibold text-gray-900 mb-1">
                        Bouquet: {item.bouquetName}  
                      </p>
                      <p className="text-sm text-gray-600">
                        Prix unitaire: {formatPrice(item.unitPrice)} 
                      </p>
                       <p className="text-sm text-gray-600">
                        Quantité: {item.quantity}
                      </p>
                    </div>

                    {/* Prix total */}
                    <p className="font-bold text-gray-900 text-lg">
                      {formatPrice(item.unitPrice * item.quantity)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 pt-6 border-t border-current space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Sous-total</span>
              <span className="font-semibold">
                {formatPrice(order.totalAmount - order.deliveryPrice)}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Frais de livraison</span>
              <span className="font-semibold">
                {order.deliveryPrice > 0
                  ? `${formatPrice(order.deliveryPrice)}`
                  : "Gratuite"}
              </span>
            </div>
            <div className="flex justify-between items-baseline pt-2 border-t border-current">
              <span className="text-lg font-bold text-gray-900">Total</span>
              <span className="text-2xl font-bold text-gold">
                {formatPrice(order.finalAmount)}
              </span>
            </div>
          </div>
        </div>

        {/* Next Steps — masqué pour les commandes annulées */}
        {isCancelled ? (
          <div className="bg-red-50 border border-red-200 rounded-lg p-6 mb-6">
            <h3 className="font-semibold text-red-700 mb-3">
              Commande annulée
            </h3>
            <p className="text-sm text-red-600">
              Si vous pensez qu&apos;il s&apos;agit d&apos;une erreur ou souhaitez passer une nouvelle commande, n&apos;hésitez pas à nous contacter.
            </p>
          </div>
        ) : (
          <div className="bg-brand/10 rounded-lg p-6 mb-6">
            <h3 className="font-semibold text-brand mb-3">
              Prochaines étapes
            </h3>
            <ul className="space-y-2 text-sm text-gray-700">
              <li className="flex items-start gap-2">
                <CheckCircle className="w-5 h-5 text-brand flex-shrink-0 mt-0.5" />
                <span>
                  Vous recevrez un email de confirmation à {order.customerEmail}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle className="w-5 h-5 text-brand flex-shrink-0 mt-0.5" />
                <span>
                  Nous vous contacterons pour confirmer les détails de livraison
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle className="w-5 h-5 text-brand flex-shrink-0 mt-0.5" />
                <span>
                  Votre bouquet sera préparé avec soin par nos fleuristes
                </span>
              </li>
            </ul>
          </div>
        )}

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
