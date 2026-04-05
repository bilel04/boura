import { useToast } from "@/contexts/toast";
import { ApiError } from "@/lib/api/api-client";
import ordersService from "@/lib/api/orders-service";
import type { CreateOrderDTO, Order } from "@/lib/api/types";
import { useMutation, useQuery, UseQueryOptions } from "@tanstack/react-query";

// Query keys
export const orderKeys = {
  all: ["orders"] as const,
  lists: () => [...orderKeys.all, "list"] as const,
  details: () => [...orderKeys.all, "detail"] as const,
  detail: (id: string) => [...orderKeys.details(), id] as const,
  byNumber: (orderNumber: string) =>
    [...orderKeys.details(), "number", orderNumber] as const,
};

/**
 * Hook pour créer une commande
 */
export function useCreateOrder() {
  return useMutation({
    mutationFn: (data: CreateOrderDTO) => ordersService.createOrder(data),
  });
}

/**
 * Hook pour récupérer une commande par ID
 */
export function useOrder(
  id: string,
  options?: Omit<UseQueryOptions<Order>, "queryKey" | "queryFn">,
) {
  return useQuery({
    queryKey: orderKeys.detail(id),
    queryFn: () => ordersService.getOrderById(id),
    enabled: !!id,
    ...options,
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
    queryFn: async () => {
      try {
        return await ordersService.getOrderByNumberWithToken(
          orderNumber,
          token,
        );
      } catch (err) {
        // Erreur déjà gérée par intercepteur
        throw err;
      }
    },
    enabled: !!orderNumber && !!token,
    retry: false, // Pas de retry sur 404/403
  });
}

/**
 * Hook pour vérifier une commande par email (pour vérification avant confirmation)
 */

export function useVerifyOrder() {
  return useMutation({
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
