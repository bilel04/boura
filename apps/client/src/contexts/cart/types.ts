export interface CartItem {
  id: string;
  bouquetId: string;
  name: string;
  price: number;
  quantity: number;
  imageUrl?: string;
  slug: string;
}

export interface CartState {
  items: CartItem[];
  total: number;
  count: number;
}

export type CartAction =
  | { type: 'ADD_ITEM'; payload: Omit<CartItem, 'quantity' | 'id'> }
  | { type: 'REMOVE_ITEM'; payload: { id: string } }
  | { type: 'RESTORE_ITEM'; payload: { item: CartItem; index: number } }
  | { type: 'UPDATE_QUANTITY'; payload: { id: string; quantity: number } }
  | { type: 'UPDATE_PRICES'; payload: Record<string, number> }
  | { type: 'CLEAR_CART' }
  | { type: 'LOAD_CART'; payload: CartItem[] };

export interface CartContextType {
  state: CartState;
  addItem: (item: Omit<CartItem, 'id' | 'quantity'>) => void;
  removeItem: (id: string) => void;
  /** Remet une ligne retirée à sa place, avec sa quantité. */
  restoreItem: (item: CartItem, index: number) => void;
  updateQuantity: (id: string, quantity: number) => void;
  updatePrices: (prices: Record<string, number>) => void;
  clearCart: () => void;
  isInCart: (bouquetId: string) => boolean;
  getItemQuantity: (bouquetId: string) => number;
}