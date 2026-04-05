import apiClient from "./api-client";
import type { CreateOrderDTO, Order } from "./types";

// API endpoints
const ENDPOINTS = {
  ORDERS: "/orders",
  ORDER_BY_ID: (id: string) => `/orders/${id}`,
  ORDER_BY_NUMBER: (orderNumber: string) => `/orders/number/${orderNumber}`,
  ORDER_BY_NUMBER_WITH_TOKEN: (orderNumber: string, token: string) => `/orders/number/${orderNumber}?token=${token}`,
  VERIFY_ORDER: (orderNumber: string, email: string) => `/orders/verify?orderNumber=${orderNumber}&email=${email}`,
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

  /**
   * Récupérer une commande par ID
   */
  async getOrderById(id: string): Promise<Order> {
    const response = await apiClient.get<Order>(ENDPOINTS.ORDER_BY_ID(id));
    return response.data;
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
    const response = await apiClient.get(
      ENDPOINTS.ORDER_BY_NUMBER_WITH_TOKEN(orderNumber, token),
    );
    return response.data;
  },

  /**
   * Verifier une commande par email (pour vérification avant confirmation)
   */
  async verifyOrder(orderNumber: string, email: string) {
    const response = await apiClient.get(
      ENDPOINTS.VERIFY_ORDER(orderNumber, email),
    );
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
