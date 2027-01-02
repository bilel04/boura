import { withViewTransition } from "@/lib/view-transition";
import { workshopService } from "@/services/workshop";
import type { Shop, WorkshopDay } from "@/types";
import type { Schemas } from "@boura/api-types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const workshopKeys = {
  all: ["workshop"] as const,
  day: (date: string, shop?: Shop) => ["workshop", "day", date, shop ?? ""] as const,
  days: (from: string, shop?: Shop) => ["workshop", "days", from, shop ?? ""] as const,
};

export const useWorkshopDay = (date: string, shop?: Shop) =>
  useQuery({
    queryKey: workshopKeys.day(date, shop),
    queryFn: () => workshopService.day(date, shop),
    staleTime: 0,
    // Filet quand le temps réel se tait (tablette mise en veille, réseau coupé)
    refetchInterval: 30_000,
  });

/** Les compteurs de la bande de jours. */
export const useWorkshopDays = (from: string, shop?: Shop) =>
  useQuery({
    queryKey: workshopKeys.days(from, shop),
    queryFn: () => workshopService.days(from, shop),
    refetchInterval: 30_000,
  });

export function useWorkshopMove() {
  const queryClient = useQueryClient();
  return useMutation({
    // Un geste hors ligne échoue : il n'est jamais rejoué tout seul
    networkMode: "always",
    mutationFn: ({ id, ...dto }: { id: string } & Schemas["WorkshopMoveDto"]) => workshopService.move(id, dto),
    // Confirmée par l’API, la carte rejoint sa colonne sans attendre la relecture
    onSuccess: async (_, { id, status }) => {
      await queryClient.cancelQueries({ queryKey: workshopKeys.all });
      await withViewTransition(() => {
        queryClient.setQueriesData<WorkshopDay>({ queryKey: [...workshopKeys.all, "day"] }, (day) =>
          day && { ...day, orders: day.orders.map((order) => (order.id === id ? { ...order, status } : order)) });
      });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: workshopKeys.all }),
  });
}
