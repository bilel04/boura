import apiClient from './api-client';
import type { CreateOrderDTO, Order } from './types';

// API endpoints
const ENDPOINTS = {
  ORDERS: '/orders',
  ORDER_BY_ID: (id: string) => `/orders/${id}`,
  ORDER_BY_NUMBER: (orderNumber: string) => `/orders/number/${orderNumber}`,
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
    const response = await apiClient.get<Order>(ENDPOINTS.ORDER_BY_NUMBER(orderNumber));
    return response.data;
  },

  /**
   * Récupérer toutes les commandes (pour historique client)
   */
 /*  async getOrders(): Promise<Order[]> {
    const response = await apiClient.get<Order[]>(ENDPOINTS.ORDERS);
    return response.data;
  }, */
};

export default ordersService;