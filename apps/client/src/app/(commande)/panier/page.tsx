'use client';

import { QuantityControl } from '@/components/cart/quantity-control';
import { useCart } from '@/contexts/cart';
import { useToast } from '@/contexts/toast';
import { formatPrice } from '@/lib/format';
import { ArrowLeft, ArrowRight, ShoppingBag, Trash2, Undo2 } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { PageShell } from "@/components/ui/page-shell";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { OrderTotals } from '@/components/checkout/order-totals';
import { useDeliveryZones } from '@/hooks/use-delivery-zones';
import bouquetsService from '@/lib/api/bouquets-service';
import { ApiError } from '@/lib/api/client';
import { loadSaved } from '@/lib/checkout/draft';
import { deliveryFee } from '@/lib/checkout/price';
import type { CartItem } from '@/contexts/cart/types';

/** Une ligne retirée, gardée jusqu'à la sortie du panier. */
interface Removed {
  item: CartItem;
  checking?: boolean;
  /** Pourquoi elle n'est pas revenue ; `gone` : inutile de réessayer. */
  problem?: string;
  gone?: boolean;
}

export default function PanierPage() {
  const router = useRouter();
  const { state, updateQuantity, removeItem, restoreItem, updatePrices, clearCart } = useCart();
  const { success, warning } = useToast();
  const zones = useDeliveryZones();
  // La zone ou le retrait déjà choisis dans cet onglet ; lu dans le navigateur seulement
  const [choice] = useState(() => (typeof window === 'undefined' ? undefined : loadSaved()?.draft));
  const [removed, setRemoved] = useState<Removed[]>([]);
  /** L'ordre des lignes, retirées comprises : chacune revient à sa place. */
  const [order, setOrder] = useState<string[]>([]);
  const [announcement, setAnnouncement] = useState('');
  const focusNext = useRef<string>(null);
  const restoring = useRef(new Set<string>());
  const [clearingItems, setClearingItems] = useState<Set<string>>(new Set());
  const [showClearModal, setShowClearModal] = useState(false);
  const timeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clearModalRef = useRef<HTMLDialogElement>(null);

  const ids = [...order, ...state.items.map((item) => item.bouquetId).filter((id) => !order.includes(id))];
  const rows = ids.flatMap((id): { id: string; item?: CartItem; undo?: Removed }[] => {
    const item = state.items.find((present) => present.bouquetId === id);
    if (item) return [{ id, item }];
    const undo = removed.find((entry) => entry.item.bouquetId === id);
    return undo ? [{ id, undo }] : [];
  });
  // Pendant un nouvel essai, la panne reste dite : le bouton ne disparaît pas sous le doigt
  const fee = deliveryFee(choice, zones.data, zones.errorUpdateCount > 0);
  const chosenZone = choice?.deliveryType === 'LIVRAISON' ? choice.deliveryZone : '';

  // Le bouton touché a disparu : le focus va à la ligne annoncée
  useEffect(() => {
    if (!focusNext.current) return;
    document.querySelector<HTMLElement>(`[data-focus="${focusNext.current}"]`)?.focus();
    focusNext.current = null;
  });

  useEffect(() => {
    const timeouts = timeoutsRef.current;
    return () => { timeouts.forEach(clearTimeout); };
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

  const handleRemoveItem = (item: CartItem) => {
    const id = item.bouquetId;
    const next = rows.slice(rows.findIndex((row) => row.id === id) + 1).find((row) => row.item);
    focusNext.current = next ? `line-${next.id}` : `undo-${id}`;
    setOrder(ids);
    setRemoved((current) => [...current.filter((entry) => entry.item.bouquetId !== id), { item }]);
    removeItem(id);
    setAnnouncement(`${item.name} retiré du panier`);
  };

  const patch = (id: string, change: Partial<Removed>) =>
    setRemoved((current) => current.map((entry) => (entry.item.bouquetId === id ? { ...entry, ...change } : entry)));

  /** Rétablir seulement ce que la boutique peut encore vendre. */
  const handleRestore = async ({ item }: Removed) => {
    const id = item.bouquetId;
    if (restoring.current.has(id)) return;
    restoring.current.add(id);
    patch(id, { checking: true, problem: undefined });
    const refuse = (problem: string, gone: boolean) => {
      // Le bouton disparaît au profit de la fiche : le focus le suit
      if (gone) focusNext.current = `undo-${id}`;
      patch(id, { checking: false, problem, gone });
      setAnnouncement(problem);
    };
    try {
      const bouquet = await bouquetsService.getBouquetBySlug(item.slug);
      // Le panier a été vidé pendant la vérification
      if (!restoring.current.has(id)) return;
      const price = bouquet.effectivePrice ?? bouquet.price;
      // Un prix effacé peut revenir à 0 : l’API refuserait la commande
      if (bouquet.status !== 'available' || !price) {
        refuse(`${item.name} n’est plus disponible à la commande. Le reste du panier n’a pas changé.`, true);
        return;
      }
      const index = ids.slice(0, ids.indexOf(id)).filter((other) => state.items.some((present) => present.bouquetId === other)).length;
      focusNext.current = `line-${id}`;
      restoreItem({ ...item, price }, index);
      setRemoved((current) => current.filter((entry) => entry.item.bouquetId !== id));
      setAnnouncement(price === item.price
        ? `${item.name} rétabli, quantité ${item.quantity}`
        : `${item.name} rétabli, quantité ${item.quantity}. Son prix est passé à ${formatPrice(price)}.`);
      if (price !== item.price) {
        updatePrices({ [id]: price });
        warning(`Le prix de ${item.name} est passé à ${formatPrice(price)}.`);
      }
    } catch (error) {
      if (!restoring.current.has(id)) return;
      if (error instanceof ApiError && error.statusCode === 404) {
        refuse(`${item.name} n’est plus au catalogue. Le reste du panier n’a pas changé.`, true);
      } else {
        refuse('La disponibilité n’a pas pu être vérifiée. Réessayez.', false);
      }
    } finally {
      restoring.current.delete(id);
    }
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
      setRemoved([]);
      setOrder([]);
      restoring.current.clear();
      warning('Panier vidé');
      setClearingItems(new Set());
    }, (items.length - 1) * stepDelay + animDuration));
  };

  const handleCheckout = () => {
    router.push('/checkout');
  };

  const announcer = <p key="announcer" role="status" className="sr-only">{announcement}</p>;

  const undoRow = (entry: Removed) => (
    <div key={`undo-${entry.item.bouquetId}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg border border-dashed border-gray-400 px-4 py-3 text-left">
      <p className="min-w-0 wrap-break-word">
        {entry.problem && entry.gone ? entry.problem : `${entry.item.name} retiré du panier`}
        {entry.problem && !entry.gone && <span className="block text-sm text-red-700">{entry.problem}</span>}
      </p>
      {entry.gone ? (
        <Link href={`/bouquets/${entry.item.slug}`} data-focus={`undo-${entry.item.bouquetId}`} className="flex min-h-11 items-center text-brand-dark underline">Voir la fiche</Link>
      ) : (
        <button
          type="button"
          data-focus={`undo-${entry.item.bouquetId}`}
          aria-label={`Annuler la suppression de ${entry.item.name}`}
          aria-disabled={entry.checking}
          onClick={() => handleRestore(entry)}
          className="flex min-h-11 cursor-pointer items-center gap-2 font-medium text-brand-dark underline aria-disabled:opacity-60"
        >
          <Undo2 aria-hidden className="size-4" />
          {entry.checking ? 'Vérification…' : 'Annuler la suppression'}
        </button>
      )}
    </div>
  );

  // Panier vide
  if (state.items.length === 0) {
    return (
      <>
      {announcer}
      <PageShell className="py-12">
        <Container>
          <div className="max-w-2xl mx-auto space-y-4 text-center">
            {rows.map((row) => row.undo && undoRow(row.undo))}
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
      </>
    );
  }

  return (
    <>
    {announcer}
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
              {rows.map(({ item, undo }, index) => !item ? undoRow(undo!) : (
                <div
                  key={item.id}
                  role="group"
                  aria-label={item.name}
                  tabIndex={-1}
                  data-focus={`line-${item.bouquetId}`}
                  className={`bg-white rounded-lg shadow-sm p-4 md:p-6 
                           transition-all duration-300
                           hover:shadow-lg hover:scale-[1.02]
                           animate-fade-in-scale
                           ${clearingItems.has(item.id) ? 'opacity-0 scale-95 -translate-x-4' : ''}`}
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
                        aria-label={`Retirer ${item.name} du panier`}
                        onClick={() => handleRemoveItem(item)}
                        className="flex min-h-11 min-w-11 items-center justify-center gap-2 px-3 py-2 text-md text-red-600 
                                 hover:bg-red-50 rounded-lg 
                                 transition-all duration-300
                                 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Retirer</span>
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

                <div className="mb-6">
                  <OrderTotals subtotal={state.total} fee={fee} />
                  {fee.kind === 'unknown' && (
                    <p className="mt-3 text-sm text-gray-600">
                      {!chosenZone ? 'Les frais s’affichent dès que vous choisissez la zone. Le retrait est sans frais.'
                        : zones.data ? `La livraison à ${chosenZone} n’est plus proposée. Choisissez une autre zone à la commande.`
                        : `Chargement du tarif pour ${chosenZone}…`}
                    </p>
                  )}
                  {fee.kind === 'unavailable' && (
                    <div className="mt-3 text-sm text-gray-600">
                      <p>Les tarifs ne se chargent pas. Vous pouvez continuer : rien n’est envoyé sans le total exact.</p>
                      <button type="button" aria-disabled={zones.isFetching} className="min-h-11 cursor-pointer text-brand-dark underline aria-disabled:opacity-60" onClick={() => { if (!zones.isFetching) void zones.refetch(); }}>
                        {zones.isFetching ? 'Nouvel essai…' : 'Réessayer'}
                      </button>
                    </div>
                  )}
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
              </div>
            </div>
          </div>
        </div>
      </Container>
    </PageShell>

      {/* Modal confirmation vider panier */}
      <dialog
        ref={clearModalRef}
        onClose={() => setShowClearModal(false)}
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