'use client';

import { QuantityControl } from '@/components/cart/quantity-control';
import { useCart } from '@/contexts/cart';
import { useToast } from '@/contexts/toast';
import { formatPrice } from '@/lib/format';
import { ArrowLeft, ArrowRight, ShoppingBag, Trash2, TruckIcon } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { PageShell } from "@/components/ui/page-shell";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";

export default function PanierPage() {
  const router = useRouter();
  const { state, updateQuantity, removeItem, clearCart } = useCart();
  const { success, warning } = useToast();
  const [removingItemId, setRemovingItemId] = useState<string | null>(null);
  const [clearingItems, setClearingItems] = useState<Set<string>>(new Set());
  const [showClearModal, setShowClearModal] = useState(false);
  const timeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clearModalRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const timeouts = timeoutsRef.current;
    return () => { timeouts.forEach(clearTimeout); };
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
      <PageShell className="py-12">
        <Container>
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
                className="inline-flex items-center gap-2 px-6 py-3 bg-brand text-white rounded-lg font-semibold 
                         hover:bg-brand-dark transition-all duration-300 
                         hover:-translate-y-1 hover:shadow-xl active:translate-y-0
                         animate-scale-in"
                style={{ animationDelay: '200ms' }}
              >
                Découvrir nos bouquets
                <ArrowRight className="w-5 h-5" />
              </Link>
            </div>
          </div>
        </Container>
      </PageShell>
    );
  }

  return (
    <>
    <PageShell className="py-12">
      <Container>
        <div className="max-w-6xl mx-auto">
          {/* Header avec fade-in */}
          <PageHeader title="Mon panier" subtitleClassName="text-base">
            {state.count} {state.count === 1 ? 'article' : 'articles'} dans votre panier
          </PageHeader>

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
                  {/* Sous 768 px, le total et les commandes passent sous l'image : le nom garde sa largeur */}
                  <div className="grid grid-cols-[5rem_minmax(0,1fr)] items-start gap-x-4 gap-y-3 md:grid-cols-[8rem_minmax(0,1fr)_auto]">
                    {/* Image */}
                    <div className="relative w-20 h-20 md:w-32 md:h-32 md:row-span-2 rounded-lg overflow-hidden bg-gray-100">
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
                    <div className="min-w-0">
                      <h3 className="text-lg font-semibold text-gray-900 wrap-break-word mb-1">
                        {item.name}
                      </h3>
                      <p className="text-md text-gray-600">
                        Prix unitaire : <span className="whitespace-nowrap">{formatPrice(item.price)}</span>
                      </p>
                    </div>

                    {/* Prix total item */}
                    <p className="col-span-2 flex items-baseline justify-between gap-4 md:col-span-1 md:justify-end">
                      <span className="text-md text-gray-600 md:sr-only">Total</span>
                      <span className="text-lg font-bold text-brand whitespace-nowrap">
                        {formatPrice(item.price * item.quantity)}
                      </span>
                    </p>

                    {/* Quantity & Remove */}
                    <div className="col-span-2 flex items-center justify-between gap-4 md:col-start-2">
                      <QuantityControl
                        quantity={item.quantity}
                        onIncrease={() => handleUpdateQuantity(item.id, item.quantity + 1)}
                        onDecrease={() => handleUpdateQuantity(item.id, item.quantity - 1)}
                        min={1}
                        max={10}
                      />

                      <button
                        type="button"
                        aria-label={`Retirer ${item.name}`}
                        onClick={() => handleRemoveItem(item.bouquetId, item.name)}
                        className="flex min-h-11 min-w-11 items-center justify-center gap-2 px-3 py-2 text-md text-red-600 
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
                  <div className="flex flex-wrap justify-between gap-x-4 text-md">
                    <span className="text-gray-600">
                      Sous-total ({state.count} {state.count === 1 ? 'article' : 'articles'})
                    </span>
                    <span className="font-semibold text-gray-900 whitespace-nowrap">
                      {formatPrice(state.total)}
                    </span>
                  </div>

                  <div className="flex justify-between text-md">
                    <span className="text-gray-600">Livraison</span>
                    <span className="font-semibold text-green-600">Gratuite</span>
                  </div>

                  <div className="border-t border-current pt-3 mt-3">
                    <div className="flex flex-wrap justify-between items-baseline gap-x-4">
                      <span className="text-lg font-bold text-gray-900">Total</span>
                      <span className="text-2xl font-bold text-gold whitespace-nowrap">
                        {formatPrice(state.total)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Checkout Button avec hover */}
                <Button
                  type="button"
                  size="lg"
                  onClick={handleCheckout}
                  className="w-full mb-3 hover:-translate-y-1 hover:shadow-xl active:translate-y-0"
                >
                  Passer la commande
                  <ArrowRight className="w-5 h-5" />
                </Button>

                {/* Continue Shopping */}
                <Button
                  asChild
                  variant="secondary"
                  className="w-full hover:-translate-y-0.5 active:translate-y-0"
                >
                  <Link href="/bouquets">
                    <ArrowLeft className="w-5 h-5" />
                    Continuer mes achats
                  </Link>
                </Button>

                {/* Security Info avec pulse-soft */}
                <div className="mt-6 pt-6 border-t border-current">
                  <div className="flex items-start gap-2 text-md text-gray-600">
                    <TruckIcon className="w-5 h-5 text-green-600 flex-shrink-0 animate-pulse-soft" />
                    <p>Livraison garantie</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </PageShell>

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