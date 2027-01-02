'use client';

import React, { createContext, useReducer, useEffect, useCallback } from 'react';
import { cartReducer, initialCartState } from './cart-reducer';
import type { CartContextType, CartItem } from './types';

// Créer le Context
export const CartContext = createContext<CartContextType | undefined>(undefined);

// LocalStorage key
const CART_STORAGE_KEY = 'boura-cart';

// Cart Provider Component
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, initialCartState);
  // Faux tant que le panier sauvegardé n'a pas été relu
  const [hydrated, markHydrated] = useReducer(() => true, false);

  // Charger le panier depuis localStorage au montage
  useEffect(() => {
    try {
      const savedCart = localStorage.getItem(CART_STORAGE_KEY);
      if (savedCart) {
        const items: CartItem[] = JSON.parse(savedCart);
        dispatch({ type: 'LOAD_CART', payload: items });
      }
    } catch (error) {
      console.error('Error loading cart from localStorage:', error);
    }
    markHydrated();
  }, []);

  // Sauvegarder le panier dans localStorage à chaque changement
  // Jamais avant la relecture : le panier vide du montage l'écraserait
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(state.items));
    } catch (error) {
      console.error('Error saving cart to localStorage:', error);
    }
  }, [state.items, hydrated]);

  // Ajouter un item au panier
  const addItem = useCallback((item: Omit<CartItem, 'id' | 'quantity'>) => {
    dispatch({ type: 'ADD_ITEM', payload: item });
  }, []);

  // Supprimer un item du panier
  const removeItem = useCallback((id: string) => {
    dispatch({ type: 'REMOVE_ITEM', payload: { id } });
  }, []);

  const restoreItem = useCallback((item: CartItem, index: number) => {
    dispatch({ type: 'RESTORE_ITEM', payload: { item, index } });
  }, []);

  // Mettre à jour la quantité d'un item
  const updateQuantity = useCallback((id: string, quantity: number) => {
    dispatch({ type: 'UPDATE_QUANTITY', payload: { id, quantity } });
  }, []);

  // Vider le panier
  const clearCart = useCallback(() => {
    dispatch({ type: 'CLEAR_CART' });
  }, []);

  // Vérifier si un bouquet est dans le panier
  const isInCart = useCallback(
    (bouquetId: string) => {
      return state.items.some((item) => item.bouquetId === bouquetId);
    },
    [state.items]
  );

  // Obtenir la quantité d'un bouquet dans le panier
  const getItemQuantity = useCallback(
    (bouquetId: string) => {
      const item = state.items.find((item) => item.bouquetId === bouquetId);
      return item ? item.quantity : 0;
    },
    [state.items]
  );

  const value: CartContextType = {
    state,
    addItem,
    removeItem,
    restoreItem,
    updateQuantity,
    updatePrices: prices => dispatch({ type: 'UPDATE_PRICES', payload: prices }),
    clearCart,
    isInCart,
    getItemQuantity,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}