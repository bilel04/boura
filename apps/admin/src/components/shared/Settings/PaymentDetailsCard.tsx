"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePaymentDetails, useUpdatePaymentDetails } from "@/queries/settings";
import { useState } from "react";
import type { KeyboardEvent } from "react";
import { toast } from "sonner";

const FIELDS = [
  { key: "beneficiary", label: "Bénéficiaire", max: 100, help: "Nom à qui envoyer un mandat ou un virement." },
  { key: "rib", label: "RIB", max: 60, help: "Sans bénéficiaire ni RIB, le virement n’est pas proposé." },
] as const;

/** Enregistré à part : ces champs ne sont pas des nombres comme les autres réglages. */
export function PaymentDetailsCard() {
  const details = usePaymentDetails();
  const update = useUpdatePaymentDetails();
  const [draft, setDraft] = useState<{ beneficiary?: string; rib?: string }>({});
  const dirty = Object.keys(draft).length > 0;

  function save() {
    if (!dirty || update.isPending) return;
    update.mutate(draft, {
      onSuccess: () => {
        setDraft({});
        toast.success("Coordonnées de paiement enregistrées.");
      },
      onError: (error) => toast.error(error.message),
    });
  }

  // Entrée ne doit pas envoyer le formulaire des réglages qui entoure la carte
  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    save();
  }

  return (
    <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
      <div>
        <h2 className="font-heading text-xl text-primary">Paiement d’avance</h2>
        <p className="text-sm text-muted-foreground">Ce que le client voit sur le suivi de sa commande</p>
      </div>
      {details.isError && (
        <p role="alert" className="text-sm text-destructive">Coordonnées indisponibles.</p>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {FIELDS.map(({ key, label, max, help }) => (
          <div key={key} className="space-y-1.5">
            <Label htmlFor={`payment-${key}`}>{label}</Label>
            <Input
              id={`payment-${key}`}
              maxLength={max}
              disabled={!details.data}
              value={draft[key] ?? details.data?.[key] ?? ""}
              onChange={(event) => setDraft((current) => ({ ...current, [key]: event.target.value }))}
              onKeyDown={onKeyDown}
              className="min-h-11 border-herbier-field"
            />
            <p className="text-sm text-muted-foreground">{help}</p>
          </div>
        ))}
      </div>
      <Button type="button" variant="outline" className="min-h-11 rounded-full" disabled={!dirty || update.isPending} onClick={save}>
        Enregistrer les coordonnées
      </Button>
    </section>
  );
}
