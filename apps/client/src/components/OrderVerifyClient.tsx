"use client";

import { useVerifyOrder } from "@/hooks/use-orders";
import { OrderStatus } from "@/lib/api/types";
import { formatDate } from "@/lib/format";
import { Search, XCircle } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { PageShell } from "@/components/ui/page-shell";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";

const STATUS_LABELS: Record<OrderStatus, string> = {
  [OrderStatus.DRAFT]: "En cours de préparation avec nous",
  [OrderStatus.PENDING]: "Confirmation en attente",
  [OrderStatus.AWAITING_PAYMENT]: "En attente de paiement",
  [OrderStatus.CONFIRMED]: "Confirmée",
  [OrderStatus.PREPARING]: "En préparation",
  [OrderStatus.READY]: "Prête",
  [OrderStatus.DELIVERED]: "Remise",
  [OrderStatus.CANCELLED]: "Annulée",
};

export default function OrderVerifyClient() {
  const searchParams = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(
    searchParams.get("orderNumber") || "",
  );
  const [email, setEmail] = useState("");

  const { mutate: verifyOrder, data: order, isPending, error } = useVerifyOrder();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    verifyOrder({ orderNumber: orderNumber.trim(), email: email.trim() });
  };

  return (
    <PageShell className="py-12">
      <Container>
        <div className="max-w-2xl mx-auto">
          <PageHeader title="Vérifier ma commande" className="mb-8">
            Suivez l&apos;état de votre commande en temps réel
          </PageHeader>

          <div
            className="bg-white rounded-xl shadow-lg p-6 md:p-8 mb-8 animate-fade-in-scale"
            style={{ animationDelay: "200ms" }}
          >
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="group">
                <label
                  htmlFor="orderNumber"
                  className="block text-sm font-medium text-gray-700 mb-2 transition-colors duration-300"
                >
                  Numéro de commande
                </label>
                <input
                  type="text"
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                  placeholder="BOU-20260404-768"
                  required
                  className="w-full px-4 py-3 pl-12 border border-gray-300 rounded-lg 
                             focus:ring-2 focus:ring-brand focus:border-transparent 
                             transition-all duration-300 
                             group-hover:border-gray-400
                             placeholder:text-gray-400 placeholder:transition-opacity"
                />
              </div>

              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-gray-700 mb-2 transition-colors duration-300"
                >
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="votre.email@example.com"
                  required
                  className="w-full px-4 py-3 pl-12 border border-gray-300 rounded-lg 
                             focus:ring-2 focus:ring-brand focus:border-transparent 
                             transition-all duration-300 
                             group-hover:border-gray-400
                             placeholder:text-gray-400 placeholder:transition-opacity"
                />
              </div>

              <button
                type="submit"
                disabled={isPending}
                className="w-full flex items-center justify-center gap-2 px-6 py-4 
                         bg-gradient-to-r from-brand to-brand-dark text-white rounded-lg font-semibold 
                         hover:shadow-xl transition-all duration-300 
                         hover:-translate-y-1 active:translate-y-0
                         disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
              >
                {isPending ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Vérification en cours...
                  </>
                ) : (
                  <>
                    <Search className="w-5 h-5" />
                    Vérifier ma commande
                  </>
                )}
              </button>
            </form>
          </div>

          {order && (
            <div role="status" className="bg-white rounded-xl shadow-lg p-6 mb-8 animate-fade-in-scale">
              <h2 className="font-semibold text-gray-900 mb-3">Commande {order.orderNumber}</h2>
              <p className="text-gray-700">Statut : <strong>{STATUS_LABELS[order.status]}</strong></p>
              {order.deliveryDate && (
                <p className="text-gray-700">Date prévue : <strong>{formatDate(order.deliveryDate)}</strong></p>
              )}
              <p className="text-sm text-gray-500 mt-4">
                Le détail de la commande s&apos;ouvre avec le lien reçu par e-mail.
              </p>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 animate-fade-in-scale">
              <div className="flex items-start gap-3">
                <XCircle className="w-6 h-6 text-red-600 flex-shrink-0 animate-pulse" />
                <div>
                  <h3 className="font-semibold text-red-900 mb-1">Erreur</h3>
                  <p className="text-sm text-red-700">{error.message}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </Container>
    </PageShell>
  );
}
