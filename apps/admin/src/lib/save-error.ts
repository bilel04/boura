import { ApiError } from "@/lib/api/axios";

/** Un enregistrement refusé se corrige ; resté sans réponse, il se rejoue. */
export function describeSaveError(error: unknown) {
  const refused =
    error instanceof ApiError && error.statusCode > 0 && error.statusCode < 500;
  return {
    message: error instanceof Error ? error.message : "Une erreur est survenue.",
    retry: !refused,
    hint: refused
      ? "Votre saisie est conservée. Corrigez, puis réessayez."
      : "Votre saisie est conservée. Vous pouvez réessayer.",
  };
}
