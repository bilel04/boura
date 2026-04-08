"use client";

import { useVerifyOrder } from "@/hooks/use-orders";
import { CheckCircle, Search, Sparkles, XCircle } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

export default function OrderVerifyClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isVisible, setIsVisible] = useState(false);
  const [orderNumber, setOrderNumber] = useState("");

  useEffect(() => {
    setIsVisible(true);

    // Check if token in URL
    setOrderNumber(searchParams.get("orderNumber") || "");
  }, [searchParams]);

  /* const [orderNumber, setOrderNumber] = useState(
    searchParams.get("orderNumber") || "",
  ); */
  const [email, setEmail] = useState("");

  const { mutateAsync: verifyOrder, isPending, error } = useVerifyOrder();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const order = await verifyOrder({ orderNumber, email });
    router.push(
      `/order-confirmation/${order.orderNumber}?token=${order.verificationToken}`,
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white py-12 mt-48">
      <div className="container mx-auto px-4">
        <div className="max-w-2xl mx-auto">
          <div
            className={`text-center mb-8 transition-all duration-700 ${
              isVisible
                ? "opacity-100 translate-y-0"
                : "opacity-0 -translate-y-4"
            }`}
          >
            <div className="inline-flex items-center gap-2 mb-4">
              <Sparkles className="w-6 h-6 text-[#d4af37] animate-pulse-soft" />
              <h1
                className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-[#2d5f3f] to-[#1d4f2f] bg-clip-text text-transparent"
                style={{ fontFamily: "Playfair Display, serif" }}
              >
                Vérifier ma commande
              </h1>
              <Sparkles className="w-6 h-6 text-[#d4af37] animate-pulse-soft" />
            </div>
            <p
              className="text-lg text-gray-600 animate-fade-in-up"
              style={{ animationDelay: "100ms" }}
            >
              Suivez l'état de votre commande en temps réel
            </p>
          </div>

          <div
            className="bg-white rounded-xl shadow-lg p-6 md:p-8 mb-8 animate-fade-in-scale"
            style={{ animationDelay: "200ms" }}
          >
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="group">
                <label
                  htmlFor="orderNumver"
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
                             focus:ring-2 focus:ring-[#2d5f3f] focus:border-transparent 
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
                             focus:ring-2 focus:ring-[#2d5f3f] focus:border-transparent 
                             transition-all duration-300 
                             group-hover:border-gray-400
                             placeholder:text-gray-400 placeholder:transition-opacity"
                />
              </div>

              <button
                type="submit"
                disabled={isPending}
                className="w-full flex items-center justify-center gap-2 px-6 py-4 
                         bg-gradient-to-r from-[#2d5f3f] to-[#1d4f2f] text-white rounded-lg font-semibold 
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
      </div>
    </div>
  );
}
