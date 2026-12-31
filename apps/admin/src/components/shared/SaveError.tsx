import { TriangleAlert } from "lucide-react";
import { describeSaveError } from "@/lib/save-error";

/** Échec d'un enregistrement, au-dessus des boutons : visible sans défiler. */
export function SaveError({ error }: { readonly error: unknown }) {
  const { message, hint } = describeSaveError(error);
  return (
    <div
      role="alert"
      className="flex shrink-0 items-start gap-2 border-t bg-error-container px-4 py-2 text-sm text-on-error-container sm:px-5"
    >
      <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      <p>
        <span className="block font-semibold">{message}</span>
        {hint}
      </p>
    </div>
  );
}
