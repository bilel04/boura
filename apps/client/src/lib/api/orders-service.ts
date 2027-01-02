import { apiClient } from "./client";
import type { CreateOrderDTO, Order, OrderCheck, OrderLookup } from "./types";

// API endpoints
const ENDPOINTS = {
  ORDERS: "/orders",
  ORDER_BY_NUMBER: (orderNumber: string) => `/orders/number/${orderNumber}`,
  VERIFY_ORDER: "/orders/verify",
  LOOKUP: "/orders/lookup",
};

// Service pour les commandes
export const ordersService = {
  /**
   * Créer une nouvelle commande
   */
  async createOrder(data: CreateOrderDTO): Promise<Order> {
    const response = await apiClient.post<Order>(ENDPOINTS.ORDERS, data);
    return response.data;
  },

  /** La commande qu'un envoi resté sans réponse a créée, ou `null`. Rien n'est créé. */
  async lookup(clientRequestId: string, email: string): Promise<Order | null> {
    const response = await apiClient.post<OrderLookup>(ENDPOINTS.LOOKUP, { clientRequestId, email });
    return response.data.order;
  },

  /**
   * Récupérer une commande par numéro
   */
  async getOrderByNumber(orderNumber: string): Promise<Order> {
    const response = await apiClient.get<Order>(
      ENDPOINTS.ORDER_BY_NUMBER(orderNumber),
    );
    return response.data;
  },

  /**
   * 
   * @param orderNumber 
   * @param token 
   * @returns 
   * Récupérer une commande par numéro avec token de vérification (pour confirmation)
   */

  async getOrderByNumberWithToken(orderNumber: string, token: string) {
    const response = await apiClient.get<Order>(
      ENDPOINTS.ORDER_BY_NUMBER(orderNumber),
      { headers: { "X-Tracking-Token": token } },
    );
    return response.data;
  },

  /**
   * Verifier une commande par email (pour vérification avant confirmation)
   */
  async verifyOrder(orderNumber: string, email: string) {
    const response = await apiClient.post<OrderCheck>(ENDPOINTS.VERIFY_ORDER, { orderNumber, email });
    return response.data;
  }

  /**
   * Récupérer toutes les commandes (pour historique client)
   */
  /*  async getOrders(): Promise<Order[]> {
    const response = await apiClient.get<Order[]>(ENDPOINTS.ORDERS);
    return response.data;
  }, */
};

export default ordersService;
