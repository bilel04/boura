'use client';

import { useContext } from 'react';
import { CartContext } from './cart-context';
import type { CartContextType } from './types';

/**
 * Hook principal pour accéder au panier
 * @throws Error si utilisé hors du CartProvider
 */
export function useCart(): CartContextType {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }

  return context;
}

/**
 * Hook pour obtenir uniquement le nombre d'items dans le panier
 * Utile pour le badge du header
 */
export function useCartCount(): number {
  const { state } = useCart();
  return state.count;
}

/**
 * Hook pour obtenir uniquement le total du panier
 * Utile pour afficher le prix total
 */
export function useCartTotal(): number {
  const { state } = useCart();
  return state.total;
}

/**
 * Hook pour obtenir les items du panier
 * Utile pour la page panier
 */
export function useCartItems() {
  const { state } = useCart();
  return state.items;
}

/**
 * Hook pour les actions du panier
 * Utile quand on a besoin uniquement des actions sans le state
 */
export function useCartActions() {
  const { addItem, removeItem, updateQuantity, clearCart, isInCart, getItemQuantity } =
    useCart();

  return {
    addItem,
    removeItem,
    updateQuantity,
    clearCart,
    isInCart,
    getItemQuantity,
  };
}