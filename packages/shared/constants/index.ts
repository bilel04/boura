export const ORDER_STATUSES = {
  PENDING: 'PENDING',
  CONFIRMED: 'CONFIRMED',
  PREPARING: 'PREPARING',
  READY: 'READY',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
} as const;

export const ROLES = {
  ADMIN: 'ADMIN',
  FLEURISTE: 'FLEURISTE',
} as const;

export const PRODUCT_UNITS = {
  PIECE: 'piece',
  BUNCH: 'bunch',
  STEM: 'stem',
} as const;