import type { Schemas } from "@boura/api-types";
import { useQuery } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api/axios";

export type CurrentUser = Schemas["UserDto"];

export const currentUserKey = ["auth", "me"] as const;

/** Le compte connecté, lu auprès de l'API ; `null` sans session. */
export async function fetchCurrentUser(): Promise<CurrentUser | null> {
  try {
    return (await api.get<CurrentUser>("/auth/me")).data;
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 401) return null;
    throw error;
  }
}

export function useCurrentUser() {
  return useQuery({
    queryKey: currentUserKey,
    queryFn: fetchCurrentUser,
    // Une session fermée se voit au premier refus de l'API, pas en redemandant
    staleTime: Infinity,
    // Hors ligne, la requête échoue au lieu d'attendre sans fin : l'écran d'erreur le dit
    networkMode: "always",
  });
}
