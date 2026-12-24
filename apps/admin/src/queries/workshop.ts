import { workshopService } from "@/services/workshop";
import type { Shop } from "@/types";
import type { Schemas } from "@boura/api-types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export const workshopKeys = {
  all: ["workshop"] as const,
  day: (date: string, shop?: Shop) => ["workshop", date, shop ?? ""] as const,
};

export const useWorkshopDay = (date: string, shop?: Shop) =>
  useQuery({
    queryKey: workshopKeys.day(date, shop),
    queryFn: () => workshopService.day(date, shop),
    staleTime: 0,
    // Filet quand le temps réel se tait (tablette mise en veille, réseau coupé)
    refetchInterval: 30_000,
  });

export function useWorkshopMove() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...dto }: { id: string } & Schemas["WorkshopMoveDto"]) => workshopService.move(id, dto),
    onSettled: () => queryClient.invalidateQueries({ queryKey: workshopKeys.all }),
  });
}
