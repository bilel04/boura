import type { Schemas } from "@boura/api-types";
import { api } from "@/lib/api/axios";
import { forgetCachedToken, getAccessToken } from "@/lib/api/session-refresh";
import type { ChangePasswordInput } from "@/schemas/auth.schema";
import { getSession, signOut } from "next-auth/react";

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  accessTokenExpires: number;
}

/**
 * L'API coupe toutes les sessions du compte et renvoie une paire neuve, à
 * enregistrer dans la session avant toute autre requête.
 */
export async function changePassword(
  values: Pick<ChangePasswordInput, "currentPassword" | "newPassword">,
): Promise<SessionTokens> {
  const { data } = await api.patch<Schemas["ChangePasswordResponseDto"]>("/auth/change-password", values);
  forgetCachedToken();
  return {
    accessToken: data.accessToken,
    refreshToken: data.refreshToken,
    accessTokenExpires: Date.now() + 15 * 60 * 1000,
  };
}

const REVOCATION_TIMEOUT_MS = 5000;

async function revokeTokens() {
  // Renouveler d'abord si besoin : c'est la paire courante qu'il faut révoquer
  await getAccessToken();
  const session = await getSession();
  if (session) {
    await api.post("/auth/logout", { refreshToken: session.refreshToken });
  }
}

/** Révoque les jetons côté API, puis ferme la session même sans réponse. */
export async function logout(callbackUrl: string) {
  try {
    // Le délai couvre aussi le renouvellement, qui n'a pas le sien
    await Promise.race([
      revokeTokens(),
      new Promise((resolve) => setTimeout(resolve, REVOCATION_TIMEOUT_MS)),
    ]);
  } catch {
    // La déconnexion locale a lieu quoi qu'il arrive
  }
  await signOut({ callbackUrl });
}
