"use client";

import type { UseFormReturn } from "react-hook-form";

export interface GiftValues {
  isGift?: boolean;
  recipientName?: string;
  recipientPhone?: string;
  cardMessage?: string;
  cardAnonymous?: boolean;
}

const input = "min-h-11 w-full rounded-lg border border-herbier-field bg-background px-3 py-2 text-foreground";

export function GiftFields({ form }: { readonly form: UseFormReturn<GiftValues> }) {
  const errors = form.formState.errors;
  const isGift = form.watch("isGift");
  return (
    <fieldset className="grid gap-3">
      <label className="flex min-h-11 items-center gap-2 font-medium">
        <input type="checkbox" {...form.register("isGift")} />
        C’est un cadeau
      </label>
      {isGift && (
        <>
          <label className="grid gap-1.5 text-sm font-medium">
            Nom du destinataire
            <input className={input} maxLength={100} {...form.register("recipientName")} />
          </label>
          {errors.recipientName && <p role="alert" className="text-sm text-destructive">{errors.recipientName.message}</p>}
          <label className="grid gap-1.5 text-sm font-medium">
            Téléphone du destinataire
            <input className={input} type="tel" {...form.register("recipientPhone")} />
          </label>
          {errors.recipientPhone && <p role="alert" className="text-sm text-destructive">{errors.recipientPhone.message}</p>}
          <div className="grid gap-1">
            <label className="grid gap-1.5 text-sm font-medium">
              Mot sur la carte (facultatif)
              <textarea className={input} maxLength={300} {...form.register("cardMessage")} />
            </label>
            <p className="text-right text-xs text-muted-foreground">{(form.watch("cardMessage") ?? "").length} / 300</p>
          </div>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" {...form.register("cardAnonymous")} />
            Ne pas dire qui offre
          </label>
        </>
      )}
    </fieldset>
  );
}

/** Les champs cadeau et le créneau, tels que l'API les attend. */
export function orderExtras(
  values: GiftValues & { slotId?: string },
  overbook: boolean,
) {
  return {
    slotId: values.slotId || undefined,
    overbook: overbook || undefined,
    isGift: values.isGift || undefined,
    ...(values.isGift && {
      recipientName: values.recipientName?.trim() || undefined,
      recipientPhone: values.recipientPhone?.trim() || undefined,
      cardMessage: values.cardMessage?.trim() || undefined,
      cardAnonymous: values.cardAnonymous || undefined,
    }),
  };
}
