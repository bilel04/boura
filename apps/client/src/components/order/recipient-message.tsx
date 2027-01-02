"use client";

import { Button } from "@/components/ui/button";
import { Copy, EyeOff } from "lucide-react";
import { useState } from "react";

/** Un message que l’acheteur envoie lui-même : ni prix ni nom d’acheteur, et Boura n’écrit pas au proche. */
export function RecipientMessage({ name, when, place, phone }: {
  readonly name: string;
  readonly when: string;
  readonly place?: string;
  readonly phone: string;
}) {
  const [copied, setCopied] = useState(false);
  const message = `Bonjour ${name}, un bouquet Boura vous est destiné. Livraison prévue ${when}${place ? `, à ${place}` : ""}. Une question ? Appelez la boutique au ${phone}.`;
  const copy = () => navigator.clipboard.writeText(message).then(() => setCopied(true), () => setCopied(false));

  return (
    <section className="space-y-3 rounded-lg border border-border bg-surface p-4">
      <h2 className="font-heading text-xl font-semibold text-brand-dark">Prévenir {name}</h2>
      <p className="text-sm">Envoyez-lui ce message si ce n’est pas une surprise. Boura ne lui écrit pas.</p>
      <p className="rounded-lg bg-soft p-3 wrap-break-word">{message}</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="secondary" onClick={copy}>
          <Copy aria-hidden className="size-4" />
          <span aria-live="polite">{copied ? "Message copié" : "Copier le message"}</span>
        </Button>
        <p className="flex items-center gap-1.5 text-sm text-subtle"><EyeOff aria-hidden className="size-4" />Sans prix ni nom d’acheteur</p>
      </div>
    </section>
  );
}
