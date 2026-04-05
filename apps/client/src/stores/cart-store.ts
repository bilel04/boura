import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface CartItem {
  id: string;
  type: 'BOUQUET' | 'CUSTOM';
  bouquet_id?: string;
  bouquet_name?: string;
  custom_composition?: {
    product_id: string;
    product_name: string;
    quantity: number;
    unit_price: number;
  }[];
  quantity: number;
  unit_price: number;
  image_url?: string;
}

interface CartState {
  items: CartItem[];
  itemCount: () => number;
  totalAmount: () => number;
  addItem: (item: CartItem) => void;
  removeItem: (itemId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  clearCart: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],

      itemCount: () => {
        return get().items.reduce((total, item) => total + item.quantity, 0);
      },

      totalAmount: () => {
        return get().items.reduce(
          (total, item) => total + item.unit_price * item.quantity,
          0
        );
      },

      addItem: (newItem) => {
        set((state) => {
          const existingIndex = state.items.findIndex(
            (item) => item.id === newItem.id
          );

          if (existingIndex >= 0) {
            const updated = [...state.items];
            updated[existingIndex].quantity += newItem.quantity;
            return { items: updated };
          }

          return { items: [...state.items, newItem] };
        });
      },

      removeItem: (itemId) => {
        set((state) => ({
          items: state.items.filter((item) => item.id !== itemId),
        }));
      },

      updateQuantity: (itemId, quantity) => {
        if (quantity <= 0) {
          get().removeItem(itemId);
          return;
        }

        set((state) => ({
          items: state.items.map((item) =>
            item.id === itemId ? { ...item, quantity } : item
          ),
        }));
      },

      clearCart: () => set({ items: [] }),
    }),
    {
      name: 'cart-storage',
    }
  )
);