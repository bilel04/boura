import ordersService from "@/lib/api/orders-service";
import type { CreateOrderDTO, Order } from "@/lib/api/types";
import { useMutation, useQuery, UseQueryOptions } from "@tanstack/react-query";

// Query keys
export const orderKeys = {
  all: ["orders"] as const,
  byNumber: (orderNumber: string) =>
    [...orderKeys.all, "number", orderNumber] as const,
};

/**
 * Hook pour créer une commande
 */
export function useCreateOrder() {
  return useMutation({
    // Hors ligne, l'envoi échoue au lieu d'attendre puis de partir seul au retour du réseau
    networkMode: "always",
    mutationFn: (data: CreateOrderDTO) => ordersService.createOrder(data),
  });
}

/**
 * Hook pour récupérer une commande par numéro
 */
export function useOrderByNumber(
  orderNumber: string,
  options?: Omit<UseQueryOptions<Order>, "queryKey" | "queryFn">,
) {
  return useQuery({
    queryKey: orderKeys.byNumber(orderNumber),
    queryFn: () => ordersService.getOrderByNumber(orderNumber),
    enabled: !!orderNumber,
    ...options,
  });
}

/**
 * Hook pour récupérer une commande par numéro et token
 */

export function useOrderByNumberWithToken(orderNumber: string, token: string) {
  return useQuery({
    queryKey: ["order", orderNumber, token],
    queryFn: () => ordersService.getOrderByNumberWithToken(orderNumber, token),
    enabled: !!orderNumber && !!token,
    retry: false, // Pas de retry sur 404/403
  });
}

/**
 * Hook pour vérifier une commande par email (pour vérification avant confirmation)
 */

export function useVerifyOrder() {
  return useMutation({
    // Hors ligne, l'envoi échoue tout de suite au lieu d'attendre sans rien dire
    networkMode: "always",
    mutationFn: ({
      orderNumber,
      email,
    }: {
      orderNumber: string;
      email: string;
    }) => ordersService.verifyOrder(orderNumber, email),
  });
}

/**
 * Hook pour récupérer l'historique des commandes
 */
/* export function useOrders(options?: Omit<UseQueryOptions<Order[]>, 'queryKey' | 'queryFn'>) {
  return useQuery({
    queryKey: orderKeys.lists(),
    queryFn: () => ordersService.getOrders(),
    ...options,
  }); 
}*/
