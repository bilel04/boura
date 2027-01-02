import type { CartState, CartAction, CartItem } from './types';

// Calculer le total du panier
function calculateTotal(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

// Calculer le nombre total d'items
function calculateCount(items: CartItem[]): number {
  return items.reduce((count, item) => count + item.quantity, 0);
}

// État initial du panier
export const initialCartState: CartState = {
  items: [],
  total: 0,
  count: 0,
};

// Reducer pour gérer les actions du panier
export function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'ADD_ITEM': {
      const existingItemIndex = state.items.findIndex(
        (item) => item.bouquetId === action.payload.bouquetId
      );

      let newItems: CartItem[];

      if (existingItemIndex > -1) {
        // Item existe déjà, augmenter la quantité
        newItems = state.items.map((item, index) =>
          index === existingItemIndex
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      } else {
        // Nouvel item, ajouter au panier
        const newItem: CartItem = {
          ...action.payload,
          id: `cart-${Date.now()}-${Math.random()}`,
          quantity: 1,
        };
        newItems = [...state.items, newItem];
      }

      return {
        items: newItems,
        total: calculateTotal(newItems),
        count: calculateCount(newItems),
      };
    }

    case 'REMOVE_ITEM': {
      const newItems = state.items.filter((item) => item.bouquetId !== action.payload.id);

      return {
        items: newItems,
        total: calculateTotal(newItems),
        count: calculateCount(newItems),
      };
    }

    case 'RESTORE_ITEM': {
      const { item, index } = action.payload;
      // Rajouté entre-temps depuis le catalogue : ne pas le compter deux fois
      if (state.items.some((present) => present.bouquetId === item.bouquetId)) return state;
      const items = state.items.toSpliced(index, 0, item);
      return { items, total: calculateTotal(items), count: calculateCount(items) };
    }

    case 'UPDATE_QUANTITY': {
      const { id, quantity } = action.payload;

      // Si quantité <= 0, supprimer l'item
      if (quantity <= 0) {
        const newItems = state.items.filter((item) => item.id !== id);
        return {
          items: newItems,
          total: calculateTotal(newItems),
          count: calculateCount(newItems),
        };
      }

      // Sinon, mettre à jour la quantité
      const newItems = state.items.map((item) =>
        item.id === id ? { ...item, quantity } : item
      );

      return {
        items: newItems,
        total: calculateTotal(newItems),
        count: calculateCount(newItems),
      };
    }

    case 'UPDATE_PRICES': {
      const items = state.items.map(item => ({
        ...item, price: action.payload[item.bouquetId] ?? item.price,
      }));
      return { ...state, items, total: calculateTotal(items) };
    }

    case 'CLEAR_CART': {
      return initialCartState;
    }

    case 'LOAD_CART': {
      const items = action.payload;
      return {
        items,
        total: calculateTotal(items),
        count: calculateCount(items),
      };
    }

    default:
      return state;
  }
}