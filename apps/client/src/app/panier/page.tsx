'use client';

import { QuantityControl } from '@/components/cart/quantity-control';
import { useCart } from '@/contexts/cart';
import { useToast } from '@/contexts/toast';
import { formatPrice } from '@/lib/format';
import { ArrowLeft, ArrowRight, ShoppingBag, Sparkles, Trash2, TruckIcon } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

export default function PanierPage() {
  const router = useRouter();
  const { state, updateQuantity, removeItem, clearCart } = useCart();
  const { success, warning } = useToast();
  const [removingItemId, setRemovingItemId] = useState<string | null>(null);
  const [clearingItems, setClearingItems] = useState<Set<string>>(new Set());
  const [showClearModal, setShowClearModal] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const timeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clearModalRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    setIsVisible(true);
    return () => { timeoutsRef.current.forEach(clearTimeout); };
  }, []);

  useEffect(() => {
    const dialog = clearModalRef.current;
    if (!dialog) return;
    const handleClose = () => setShowClearModal(false);
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, []);

  useEffect(() => {
    if (showClearModal) {
      clearModalRef.current?.showModal();
    } else if (clearModalRef.current?.open) {
      clearModalRef.current.close();
    }
  }, [showClearModal]);

  const handleUpdateQuantity = (itemId: string, newQuantity: number) => {
    updateQuantity(itemId, newQuantity);
    success('Quantité mise à jour');
  };

  const handleRemoveItem = (itemId: string, itemName: string) => {
    setRemovingItemId(itemId);
    
    // Animation delay avant suppression
    timeoutsRef.current.push(setTimeout(() => {
      removeItem(itemId);
      warning(`${itemName} retiré du panier`);
      setRemovingItemId(null);
    }, 300));
  };

  const addClearingItem = (id: string) => {
    setClearingItems(prev => new Set([...prev, id]));
  };

  const handleClearCart = () => {
    setShowClearModal(true);
  };

  const confirmClearCart = () => {
    setShowClearModal(false);
    const items = state.items;
    const stepDelay = 250;
    const animDuration = 300;

    items.forEach((item, index) => {
      timeoutsRef.current.push(setTimeout(() => addClearingItem(item.id), index * stepDelay));
    });

    timeoutsRef.current.push(setTimeout(() => {
      clearCart();
      warning('Panier vidé');
      setClearingItems(new Set());
    }, (items.length - 1) * stepDelay + animDuration));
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
              {/* Icon avec animation float */}
              <ShoppingBag className="w-16 h-16 text-gray-300 mx-auto mb-4 animate-float" />
              
              {/* Texte avec fade-in-up */}
              <h1 className="text-2xl font-bold text-gray-900 mb-2 animate-fade-in-up">
                Votre panier est vide
              </h1>
              <p className="text-gray-600 mb-8 animate-fade-in-up" style={{ animationDelay: '100ms' }}>
                Découvrez nos magnifiques bouquets et ajoutez-les à votre panier
              </p>
              
              {/* Button avec scale-in */}
              <Link
                href="/bouquets"
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#277475] text-white rounded-lg font-semibold 
                         hover:bg-[#1d4f2f] transition-all duration-300 
                         hover:-translate-y-1 hover:shadow-xl active:translate-y-0
                         animate-scale-in"
                style={{ animationDelay: '200ms' }}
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
    <>
    <div className="min-h-screen bg-gray-50 py-12 mt-48">
      <div className="container mx-auto px-4">
        <div className="max-w-6xl mx-auto">
          {/* Header avec fade-in */}
          <div
          className={`mb-12 text-center transition-all duration-700 ${
            isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'
          }`}
        >
          <div className="inline-flex items-center gap-2 mb-4">
            <Sparkles className="w-6 h-6 text-[#d4af37] animate-pulse" />
            <h1
              className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-[#277475] to-[#1d4f2f] bg-clip-text text-transparent"
              style={{ fontFamily: 'Playfair Display, serif' }}
            >
              Mon panier
            </h1>
            <Sparkles className="w-6 h-6 text-[#d4af37] animate-pulse" />
          </div>
            <p className="text-gray-600 ">
              {state.count} {state.count === 1 ? 'article' : 'articles'} dans votre panier
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Items List avec stagger */}
            <div className="lg:col-span-2 space-y-4">
              {state.items.map((item, index) => (
                <div
                  key={item.id}
                  className={`bg-white rounded-lg shadow-sm p-4 md:p-6 
                           transition-all duration-300
                           hover:shadow-lg hover:scale-[1.02]
                           animate-fade-in-scale
                           ${removingItemId === item.bouquetId || clearingItems.has(item.id) ? 'opacity-0 scale-95 -translate-x-4' : ''}`}
                  style={{ animationDelay: `${index * 100}ms` }}
                >
                  <div className="flex gap-4">
                    {/* Image */}
                    <div className="relative w-24 h-24 md:w-32 md:h-32 flex-shrink-0 rounded-lg overflow-hidden bg-gray-100">
                      {item.imageUrl ? (
                        <Image
                          src={item.imageUrl}
                          alt={item.name}
                          fill
                          className="object-cover transition-transform duration-300 hover:scale-110"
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
                          <p className="text-md text-gray-600">
                            Prix unitaire: {formatPrice(item.price)}
                          </p>
                        </div>

                        {/* Prix total item */}
                        <div className="text-right">
                          <p className="text-lg font-bold text-[#277475]">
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
                          onClick={() => handleRemoveItem(item.bouquetId, item.name)}
                          className="flex items-center gap-2 px-3 py-2 text-md text-red-600 
                                   hover:bg-red-50 rounded-lg 
                                   transition-all duration-300
                                   hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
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
                className="w-full py-3 text-md text-gray-600 
                         hover:text-red-600 hover:bg-red-50 
                         rounded-lg transition-all duration-300
                         animate-fade-in cursor-pointer"
                style={{ animationDelay: `${state.items.length * 100 + 100}ms` }}
              >
                Vider le panier
              </button>
            </div>

            {/* Summary Sidebar avec delay */}
            <div className="lg:col-span-1">
              <div
                className="bg-white rounded-lg shadow-sm p-6 sticky top-24 animate-fade-in-scale"
                style={{ animationDelay: '200ms' }}
              >
                <h2 className="text-lg font-bold text-gray-900 mb-4">Récapitulatif</h2>

                <div className="space-y-3 mb-6">
                  <div className="flex justify-between text-md">
                    <span className="text-gray-600">
                      Sous-total ({state.count} {state.count === 1 ? 'article' : 'articles'})
                    </span>
                    <span className="font-semibold text-gray-900">
                      {formatPrice(state.total)}
                    </span>
                  </div>

                  <div className="flex justify-between text-md">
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

                {/* Checkout Button avec hover */}
                <button
                  type="button"
                  onClick={handleCheckout}
                  className="w-full flex items-center justify-center gap-2 px-6 py-4 
                           bg-[#277475] text-white rounded-lg font-semibold 
                           hover:bg-[#1d4f2f] transition-all duration-300 
                           hover:-translate-y-1 hover:shadow-xl active:translate-y-0
                           mb-3"
                >
                  Passer la commande
                  <ArrowRight className="w-5 h-5" />
                </button>

                {/* Continue Shopping */}
                <Link
                  href="/bouquets"
                  className="w-full flex items-center justify-center gap-2 px-6 py-3 
                           border-2 border-gray-300 text-gray-700 rounded-lg font-semibold 
                           hover:border-[#277475] hover:text-[#277475] 
                           transition-all duration-300
                           hover:-translate-y-0.5 active:translate-y-0"
                >
                  <ArrowLeft className="w-5 h-5" />
                  Continuer mes achats
                </Link>

                {/* Security Info avec pulse-soft */}
                <div className="mt-6 pt-6 border-t">
                  <div className="flex items-start gap-2 text-md text-gray-600">
                    <TruckIcon className="w-5 h-5 text-green-600 flex-shrink-0 animate-pulse-soft" />
                    <p>Livraison garantie</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

      {/* Modal confirmation vider panier */}
      <dialog
        ref={clearModalRef}
        aria-labelledby="clear-cart-title"
        className="m-auto p-0 border-0 rounded-xl bg-transparent w-full max-w-sm backdrop:bg-black/40 backdrop:backdrop-blur-sm"
      >
        <div className="bg-white rounded-xl shadow-2xl p-6 animate-scale-in">
          <div className="flex flex-col items-center text-center gap-4">
            <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center">
              <Trash2 className="w-6 h-6 text-red-600" aria-hidden="true" />
            </div>

            <div>
              <h3 id="clear-cart-title" className="text-lg font-bold text-gray-900 mb-1">Vider le panier</h3>
              <p className="text-md text-gray-500">
                Tous les articles seront retirés. Cette action est irréversible.
              </p>
            </div>

            <div className="flex gap-3 w-full pt-2">
              <button
                type="button"
                onClick={() => setShowClearModal(false)}
                className="flex-1 py-2.5 rounded-lg border border-gray-200 text-md font-medium text-gray-700
                         hover:bg-gray-50 transition-colors duration-200 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={confirmClearCart}
                className="flex-1 py-2.5 rounded-lg bg-red-600 text-md font-medium text-white
                         hover:bg-red-700 transition-colors duration-200 cursor-pointer"
              >
                Vider
              </button>
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}