'use client';

import { useVerifyOrder } from '@/hooks/use-orders';
import { Mail, Package } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

export default function OrderVerifyClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [orderNumber, setOrderNumber] = useState(
    searchParams.get('orderNumber') || ''
  );
  const [email, setEmail] = useState('');

  const { mutateAsync: verifyOrder, isPending, error } = useVerifyOrder();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const order = await verifyOrder({ orderNumber, email });
    router.push(`/order-confirmation/${order.orderNumber}?token=${order.verificationToken}`);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="max-w-md w-full">
        <div className="bg-white rounded-lg shadow-sm p-8">
          <div className="text-center mb-6">
            <Package className="w-12 h-12 text-[#2d5f3f] mx-auto mb-4" />
            <h1 className="text-2xl font-bold text-gray-900 mb-2">
              Vérifier ma commande
            </h1>
            <p className="text-gray-600 text-sm">
              Entrez votre numéro de commande et email
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Numéro de commande
              </label>
              <input
                type="text"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="BOU-20260404-768"
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#2d5f3f] focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="votre.email@example.com"
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#2d5f3f] focus:border-transparent"
              />
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-sm text-red-600">Veuillez vérifier vos informations</p>
              </div>
            )}

            <button
              type="submit"
              disabled={isPending}
              className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-[#2d5f3f] text-white rounded-lg font-semibold hover:bg-[#1d4f2f] transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isPending ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Vérification...
                </>
              ) : (
                <>
                  <Mail className="w-5 h-5" />
                  Vérifier ma commande
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t text-center">
            <p className="text-sm text-gray-600">
              Vous avez reçu un lien par email ?
            </p>
            <p className="text-xs text-gray-500 mt-1">
              Utilisez le lien dans votre email de confirmation
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}