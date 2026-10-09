import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { colorService } from "@/services/colors";
import type { Color, ColorSwatch } from "@/types/color";
import type { ColorDto } from "@/schemas/color.schema";

export const colorKeys = {
  all: ["colors"] as const,
  lists: () => [...colorKeys.all, "list"] as const,
  active: () => [...colorKeys.all, "active"] as const,
};

export function useColors() {
  return useQuery<Color[]>({
    queryKey: colorKeys.lists(),
    queryFn: () => colorService.getAll(),
    staleTime: 60_000,
  });
}

export function useActiveColors() {
  return useQuery<ColorSwatch[]>({
    queryKey: colorKeys.active(),
    queryFn: () => colorService.getActive(),
    staleTime: 5 * 60_000,
  });
}

// Une couleur modifiée ou (dés)activée change la liste d'administration,
// la liste des couleurs actives et les bouquets qui l'affichent.
function useInvalidateColors() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: colorKeys.all });
    queryClient.invalidateQueries({ queryKey: ["bouquets"] });
  };
}

export function useCreateColor() {
  const invalidate = useInvalidateColors();
  return useMutation<Color, Error, ColorDto>({
    mutationFn: (dto) => colorService.create(dto),
    onSuccess: invalidate,
  });
}

export function useUpdateColor() {
  const invalidate = useInvalidateColors();
  return useMutation<Color, Error, { id: string; dto: ColorDto }>({
    mutationFn: ({ id, dto }) => colorService.update(id, dto),
    onSuccess: invalidate,
  });
}

export function useActivateColor() {
  const invalidate = useInvalidateColors();
  return useMutation<Color, Error, string>({
    mutationFn: (id) => colorService.activate(id),
    onSuccess: invalidate,
  });
}

export function useDeactivateColor() {
  const invalidate = useInvalidateColors();
  return useMutation<{ message: string }, Error, string>({
    mutationFn: (id) => colorService.remove(id),
    onSuccess: invalidate,
  });
}
