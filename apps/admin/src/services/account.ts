import type { Schemas } from "@boura/api-types";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api/axios";
import { type CurrentUser, fetchCurrentUser } from "@/lib/session";
import { stopUnloadWarning } from "@/lib/unload-warning";
import type { ChangePasswordInput, LoginDto } from "@/schemas/auth.schema";

/** L'API pose le cookie de session ; la lecture du compte prouve qu'il est revenu. */
export async function login(values: LoginDto): Promise<CurrentUser> {
  await api.post<Schemas["AuthResponseDto"]>("/auth/login", values);
  const user = await fetchCurrentUser();
  if (!user) {
    console.error("Cookie de session refusé : l'admin et l'API doivent partager le même domaine.");
    throw new Error("Session non ouverte");
  }
  return user;
}

/** L'API ferme toutes les sessions du compte et en rouvre une pour ce navigateur. */
export async function changePassword(
  values: Pick<ChangePasswordInput, "currentPassword" | "newPassword">,
): Promise<void> {
  await api.patch("/auth/change-password", values);
}

const LOGOUT_TIMEOUT_MS = 5000;

/** Seule l'API peut effacer le cookie : sans réponse, la session reste ouverte, et il faut le dire. */
export async function logout() {
  try {
    await api.post("/auth/logout", {}, { timeout: LOGOUT_TIMEOUT_MS });
  } catch (error) {
    // 401 : la session n'existait déjà plus
    if (!(error instanceof ApiError && error.statusCode === 401)) {
      toast.error("Déconnexion impossible : le serveur ne répond pas. Réessayez.");
      return;
    }
  }
  // Le départ est déjà confirmé : pas de seconde alerte du navigateur
  stopUnloadWarning();
  // Rechargement complet : rien de la session ne reste en mémoire
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/login");
}
