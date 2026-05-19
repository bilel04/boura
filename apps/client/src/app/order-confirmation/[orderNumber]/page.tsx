"use client";

import { useOrderByNumberWithToken } from "@/hooks/use-orders";
import { DeliveryType, OrderItem, OrderStatus, PaymentStatus } from "@/lib/api/types";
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
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";

export default function OrderConfirmationPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderNumber = params.orderNumber as string;
  const token = searchParams.get("token");

  useEffect(() => {
    if (!token) {
      // Proposer de vérifier avec email
      router.push(`/order-verify?orderNumber=${orderNumber}`);
    }
  }, [token, orderNumber, router]);

  const {
    data: order,
    isLoading,
    isError,
  } = useOrderByNumberWithToken(orderNumber, token || "");

  useEffect(() => {
    // Scroll to top
    window.scrollTo(0, 0);
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-[#277475] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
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
            className="inline-block bg-[#277475] text-white px-6 py-3 rounded-lg font-semibold hover:bg-[#1d4f2f] transition"
          >
            Vérifier avec votre email
          </Link>
        </div>
      </div>
    );
  }
  const isCancelled = order.status === OrderStatus.CANCELLED;
  const isDraft = order.status === OrderStatus.DRAFT;

  const statusConfig: Record<string, { label: string; className: string }> = {
    [OrderStatus.DRAFT]: { label: "Brouillon", className: "bg-gray-100 text-gray-700" },
    [OrderStatus.PENDING]: { label: "En attente de confirmation", className: "bg-yellow-100 text-yellow-800" },
    [OrderStatus.CONFIRMED]: { label: "Confirmée", className: "bg-blue-100 text-blue-800" },
    [OrderStatus.PREPARING]: { label: "En préparation", className: "bg-orange-100 text-orange-800" },
    [OrderStatus.READY]: { label: "En cours de livraison", className: "bg-cyan-100 text-cyan-800" },
    [OrderStatus.DELIVERED]: { label: "Livrée", className: "bg-green-100 text-green-800" },
    [OrderStatus.CANCELLED]: { label: "Annulée", className: "bg-red-100 text-red-800" },
  };
  const currentStatus = statusConfig[order.status] ?? { label: order.status, className: "bg-gray-100 text-gray-700" };

  const orderHeader = isCancelled ? (
    <div className="bg-white rounded-lg shadow-sm p-8 mb-6 text-center">
      <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
      <h1
        className="text-3xl font-bold text-gray-900 mb-2"
        style={{ fontFamily: "Playfair Display, serif" }}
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
        className="text-3xl font-bold text-gray-900 mb-2"
        style={{ fontFamily: "Playfair Display, serif" }}
      >
        Commande en brouillon
      </h1>
      <p className="text-gray-600 mb-4">
        Cette commande est en cours de traitement. Nous vous contacterons prochainement.
      </p>
      <div className="inline-block bg-gray-100 px-4 py-2 rounded-lg">
        <p className="text-sm text-gray-600">Numéro de commande</p>
        <p className="text-xl font-bold text-[#277475]">{order.orderNumber}</p>
      </div>
    </div>
  ) : (
    <div className="bg-white rounded-lg shadow-sm p-8 mb-6 text-center">
      <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
      <h1
        className="text-3xl font-bold text-gray-900 mb-2"
        style={{ fontFamily: "Playfair Display, serif" }}
      >
        Merci pour votre commande !
      </h1>
      <p className="text-gray-600 mb-4">
        Votre commande a été enregistrée avec succès.
      </p>
      <div className="inline-block bg-gray-100 px-4 py-2 rounded-lg">
        <p className="text-sm text-gray-600">Numéro de commande</p>
        <p className="text-xl font-bold text-[#277475]">
          {order.orderNumber}
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50 py-12 mt-48">
      <div className="container mx-auto px-4 max-w-4xl">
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
                <Package className="w-5 h-5 text-[#277475]" />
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
                <Truck className="w-5 h-5 text-[#277475]" />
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
                    {formatDate(order.deliveryDate)} à{" "}
                    {order.deliveryTime
                      ? order.deliveryTime
                      : "heure à confirmer"}
                  </b>
                </p>
              </div>
            </div>

            {/* Paiement */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <CreditCard className="w-5 h-5 text-[#277475]" />
                <h3 className="font-semibold text-gray-900">
                  Paiement en espèces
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
                <CheckCircle className="w-5 h-5 text-[#277475]" />
                <h3 className="font-semibold text-gray-900">
                  Statut de la commande
                </h3>
              </div>
              <span className={`inline-block px-3 py-1 text-sm font-medium rounded-full ${currentStatus.className}`}>
                {currentStatus.label}
              </span>
            </div>
          </div>

          {order.deliveryNotes && (
            <div className="mt-6 pt-6 border-t">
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
            {order.items.map((item: OrderItem) => (
              <div
                key={item.bouquetId}
                className="flex justify-between items-center py-3 border-b last:border-0"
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

          <div className="mt-6 pt-6 border-t space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Sous-total</span>
              <span className="font-semibold">
                {formatPrice(order.totalAmount)}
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
            <div className="flex justify-between items-baseline pt-2 border-t">
              <span className="text-lg font-bold text-gray-900">Total</span>
              <span className="text-2xl font-bold text-[#d4af37]">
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
          <div className="bg-[#277475]/10 rounded-lg p-6 mb-6">
            <h3 className="font-semibold text-[#277475] mb-3">
              Prochaines étapes
            </h3>
            <ul className="space-y-2 text-sm text-gray-700">
              <li className="flex items-start gap-2">
                <CheckCircle className="w-5 h-5 text-[#277475] flex-shrink-0 mt-0.5" />
                <span>
                  Vous recevrez un email de confirmation à {order.customerEmail}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle className="w-5 h-5 text-[#277475] flex-shrink-0 mt-0.5" />
                <span>
                  Nous vous contacterons pour confirmer les détails de livraison
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle className="w-5 h-5 text-[#277475] flex-shrink-0 mt-0.5" />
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
            className="flex-1 text-center px-6 py-3 bg-[#277475] text-white rounded-lg font-semibold hover:bg-[#1d4f2f] transition"
          >
            Retour à l'accueil
          </Link>
          <Link
            href="/bouquets"
            className="flex-1 text-center px-6 py-3 border-2 border-[#277475] text-[#277475] rounded-lg font-semibold hover:bg-[#277475] hover:text-white transition"
          >
            Continuer mes achats
          </Link>
        </div>
      </div>
    </div>
  );
}
