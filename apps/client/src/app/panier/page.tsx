'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { useCart } from '@/contexts/cart';
import { useToast } from '@/contexts/toast';
import { QuantityControl } from '@/components/cart/quantity-control';
import { Trash2, ShoppingBag, ArrowRight, ArrowLeft } from 'lucide-react';
import { formatPrice } from '@/lib/format';

export default function PanierPage() {
  const router = useRouter();
  const { state, updateQuantity, removeItem, clearCart } = useCart();
  const { success, warning } = useToast();
  const [removingItemId, setRemovingItemId] = useState<string | null>(null);

  const handleUpdateQuantity = (itemId: string, newQuantity: number) => {
    updateQuantity(itemId, newQuantity);
    success('Quantité mise à jour');
  };

  const handleRemoveItem = (itemId: string, itemName: string) => {
    setRemovingItemId(itemId);
    
    // Animation delay avant suppression
    setTimeout(() => {
      removeItem(itemId);
      warning(`${itemName} retiré du panier`);
      setRemovingItemId(null);
    }, 300);
  };

  const handleClearCart = () => {
    if (window.confirm('Êtes-vous sûr de vouloir vider votre panier ?')) {
      clearCart();
      warning('Panier vidé');
    }
  };

  const handleCheckout = () => {
    router.push('/checkout');
  };

  // Panier vide
  if (state.items.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 py-12 mt-48">
        <div className="container mx-auto px-4">
          <div className="max-w-2xl mx-auto text-center">
            <div className="bg-white rounded-lg shadow-sm p-12">
              <ShoppingBag className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <h1 className="text-2xl font-bold text-gray-900 mb-2">
                Votre panier est vide
              </h1>
              <p className="text-gray-600 mb-8">
                Découvrez nos magnifiques bouquets et ajoutez-les à votre panier
              </p>
              <Link
                href="/bouquets"
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#2d5f3f] text-white rounded-lg font-semibold hover:bg-[#1d4f2f] transition"
              >
                Découvrir nos bouquets
                <ArrowRight className="w-5 h-5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-12 mt-48">
      <div className="container mx-auto px-4">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <h1
              className="text-3xl font-bold text-gray-900 mb-2"
              style={{ fontFamily: 'Playfair Display, serif' }}
            >
              Mon Panier
            </h1>
            <p className="text-gray-600">
              {state.count} {state.count === 1 ? 'article' : 'articles'} dans votre panier
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Items List */}
            <div className="lg:col-span-2 space-y-4">
              {state.items.map((item) => (
                <div
                  key={item.id}
                  className={`bg-white rounded-lg shadow-sm p-4 md:p-6 transition-all ${
                    removingItemId === item.id ? 'opacity-50 scale-95' : ''
                  }`}
                >
                  <div className="flex gap-4">
                    {/* Image */}
                    <div className="relative w-24 h-24 md:w-32 md:h-32 flex-shrink-0 rounded-lg overflow-hidden bg-gray-100">
                      {item.imageUrl ? (
                        <Image
                          src={item.imageUrl}
                          alt={item.name}
                          fill
                          className="object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-4xl">
                          🌸
                        </div>
                      )}
                    </div>

                    {/* Details */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-4 mb-3">
                        <div className="flex-1 min-w-0">
                          <h3 className="text-lg font-semibold text-gray-900 truncate mb-1">
                            {item.name}
                          </h3>
                          <p className="text-sm text-gray-600">
                            Prix unitaire: {formatPrice(item.price)}
                          </p>
                        </div>

                        {/* Prix total item */}
                        <div className="text-right">
                          <p className="text-lg font-bold text-[#2d5f3f]">
                            {formatPrice(item.price * item.quantity)}
                          </p>
                        </div>
                      </div>

                      {/* Quantity & Remove */}
                      <div className="flex items-center justify-between gap-4">
                        <QuantityControl
                          quantity={item.quantity}
                          onIncrease={() => handleUpdateQuantity(item.id, item.quantity + 1)}
                          onDecrease={() => handleUpdateQuantity(item.id, item.quantity - 1)}
                          min={1}
                          max={10}
                        />

                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.id, item.name)}
                          className="flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span className="hidden sm:inline">Retirer</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              {/* Clear Cart Button */}
              <button
                type="button"
                onClick={handleClearCart}
                className="w-full py-3 text-sm text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
              >
                Vider le panier
              </button>
            </div>

            {/* Summary Sidebar */}
            <div className="lg:col-span-1">
              <div className="bg-white rounded-lg shadow-sm p-6 sticky top-24">
                <h2 className="text-lg font-bold text-gray-900 mb-4">Récapitulatif</h2>

                <div className="space-y-3 mb-6">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">
                      Sous-total ({state.count} {state.count === 1 ? 'article' : 'articles'})
                    </span>
                    <span className="font-semibold text-gray-900">
                      {formatPrice(state.total)}
                    </span>
                  </div>

                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Livraison</span>
                    <span className="font-semibold text-green-600">Gratuite</span>
                  </div>

                  <div className="border-t pt-3 mt-3">
                    <div className="flex justify-between items-baseline">
                      <span className="text-lg font-bold text-gray-900">Total</span>
                      <span className="text-2xl font-bold text-[#d4af37]">
                        {formatPrice(state.total)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Checkout Button */}
                <button
                  type="button"
                  onClick={handleCheckout}
                  className="w-full flex items-center justify-center gap-2 px-6 py-4 bg-[#2d5f3f] text-white rounded-lg font-semibold hover:bg-[#1d4f2f] transition mb-3"
                >
                  Passer la commande
                  <ArrowRight className="w-5 h-5" />
                </button>

                {/* Continue Shopping */}
                <Link
                  href="/bouquets"
                  className="w-full flex items-center justify-center gap-2 px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-lg font-semibold hover:border-[#2d5f3f] hover:text-[#2d5f3f] transition"
                >
                  <ArrowLeft className="w-5 h-5" />
                  Continuer mes achats
                </Link>

                {/* Security Info */}
                <div className="mt-6 pt-6 border-t">
                  <div className="flex items-start gap-2 text-sm text-gray-600">
                    <svg
                      className="w-5 h-5 text-green-600 flex-shrink-0"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                      />
                    </svg>
                    <p>Paiement sécurisé et livraison garantie</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}