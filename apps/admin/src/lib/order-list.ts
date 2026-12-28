/**
 * La recherche, les filtres et la page de la liste des commandes vivent dans
 * l'adresse : revenir d'une fiche retrouve la liste telle qu'on l'a laissée.
 */
import { SHOPS } from "@/lib/enums";
import { ORDER_STATUS_CONFIG } from "@/lib/order-status.config";
import { PAYMENT_STATUS_CONFIG } from "@/lib/payment-status.config";
import type { OrderStatus, PaymentStatus, Shop } from "@/types";

export const DELIVERY_PRESETS = ["today", "tomorrow", "this-week", "this-weekend"] as const;
export type DeliveryDatePreset = (typeof DELIVERY_PRESETS)[number];

export interface OrderCriteria {
  status: OrderStatus | "all";
  paymentStatus: PaymentStatus | "all";
  delivery: DeliveryDatePreset | null;
  refundPending: boolean;
  /** Seulement les livraisons encore à faire : le compteur du tableau de bord. */
  toDeliver: boolean;
  shop: Shop | "all";
}

export const DEFAULT_ORDER_CRITERIA: OrderCriteria = {
  status: "all",
  paymentStatus: "all",
  delivery: null,
  refundPending: false,
  toDeliver: false,
  shop: "all",
};

export interface OrderListState {
  search: string;
  criteria: OrderCriteria;
  page: number;
}

export const EMPTY_ORDER_LIST: OrderListState = { search: "", criteria: DEFAULT_ORDER_CRITERIA, page: 1 };

/** Une valeur inconnue (lien ancien, saisie à la main) est ignorée. */
function oneOf<T extends string>(value: string | null, allowed: readonly T[]): T | undefined {
  return allowed.find((item) => item === value);
}

export function parseOrderList(params: URLSearchParams): OrderListState {
  const page = Number(params.get("page"));
  return {
    search: params.get("search") ?? "",
    criteria: {
      status: oneOf(params.get("status"), Object.keys(ORDER_STATUS_CONFIG) as (keyof typeof ORDER_STATUS_CONFIG)[]) ?? "all",
      paymentStatus: oneOf(params.get("payment"), Object.keys(PAYMENT_STATUS_CONFIG) as (keyof typeof PAYMENT_STATUS_CONFIG)[]) ?? "all",
      delivery: oneOf(params.get("delivery"), DELIVERY_PRESETS) ?? null,
      refundPending: params.get("refund") === "1",
      toDeliver: params.get("todo") === "1",
      shop: oneOf(params.get("shop"), SHOPS) ?? "all",
    },
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

export function orderListQuery({ search, criteria, page }: OrderListState): string {
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  if (criteria.status !== "all") params.set("status", criteria.status);
  if (criteria.paymentStatus !== "all") params.set("payment", criteria.paymentStatus);
  if (criteria.delivery) params.set("delivery", criteria.delivery);
  if (criteria.refundPending) params.set("refund", "1");
  if (criteria.toDeliver) params.set("todo", "1");
  if (criteria.shop !== "all") params.set("shop", criteria.shop);
  if (page > 1) params.set("page", String(page));
  return params.toString();
}

export const orderListHref = (query: string) => (query ? `/orders?${query}` : "/orders");

const KEY = "boura.orders";

export const rememberOrderList = (query: string) => sessionStorage.setItem(KEY, query);

/** Le retour d'une fiche : la dernière liste vue dans cet onglet. */
export const lastOrderListHref = () => orderListHref(sessionStorage.getItem(KEY) ?? "");
