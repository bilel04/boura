"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useShopInfo, useUpdateShopInfo } from "@/queries/shop-info";
import type { ShopInfo, ShopInfoKey } from "@/types/shop-info";

interface FieldConfig {
  key: ShopInfoKey;
  label: string;
  help?: string;
  multiline?: boolean;
  type?: string;
  placeholder?: string;
}

const FIELDS: FieldConfig[] = [
  {
    key: "phone",
    label: "Téléphone",
    help: "Les 8 chiffres, sans indicatif ni + : le +216 est ajouté automatiquement. Affiché sur le site ; sert aussi au bouton WhatsApp.",
    type: "tel",
    placeholder: "27 273 760",
  },
  { key: "openingAnnouncement", label: "Annonce Boura 2", help: "Texte public de la page Boura 2. Ajoutez la date, l’adresse et les horaires dès leur confirmation.", multiline: true },
  { key: "email", label: "E-mail", type: "email" },
  {
    key: "address",
    label: "Adresse",
    help: "Une ligne par retour à la ligne.",
    multiline: true,
  },
  {
    key: "hours",
    label: "Horaires",
    help: "Une ligne par retour à la ligne, par exemple « Lundi - Samedi : 9h - 18h ».",
    multiline: true,
  },
  { key: "instagram", label: "Lien Instagram", placeholder: "https://www.instagram.com/…" },
  { key: "facebook", label: "Lien Facebook", placeholder: "https://www.facebook.com/…" },
];

export function ShopInfoForm() {
  const { data, isLoading, isError } = useShopInfo();
  const mutation = useUpdateShopInfo();
  const [draft, setDraft] = useState<Partial<ShopInfo>>({});

  if (isLoading) return <div className="h-64 animate-pulse rounded-xl border bg-white" />;
  if (isError || !data) {
    return (
      <p className="rounded-xl border bg-white p-6 text-sm text-red-600">
        Impossible de charger les coordonnées.
      </p>
    );
  }

  const values = { ...data, ...draft };
  const changed = FIELDS.filter(({ key }) => values[key] !== data[key]);
  const apiError = mutation.isError ? mutation.error.message : null;

  function handleSubmit(event: React.SyntheticEvent) {
    event.preventDefault();
    if (changed.length === 0) return;
    const dto = Object.fromEntries(changed.map(({ key }) => [key, values[key].trim() || null]));
    mutation.mutate(dto, {
      onSuccess: () => {
        setDraft({});
        toast.success("Coordonnées enregistrées");
      },
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 rounded-xl border bg-white p-6" noValidate>
      <section className="space-y-6">
        <div>
          <h2 className="text-base font-semibold text-[#277475]">Coordonnées de la boutique</h2>
          <p className="mt-1 text-xs text-gray-500">
            Affichées sur la page Contact, le pied de page et les boutons de commande. Un champ
            vide rétablit la valeur par défaut.
          </p>
        </div>

        {FIELDS.map(({ key, label, help, multiline, type, placeholder }) => (
          <div key={key} className="space-y-1.5">
            <Label htmlFor={`shop-${key}`}>{label}</Label>
            {help && <p className="text-xs text-gray-500">{help}</p>}
            {multiline ? (
              <Textarea
                id={`shop-${key}`}
                rows={3}
                value={values[key]}
                onChange={(e) => {
                  mutation.reset();
                  setDraft((d) => ({ ...d, [key]: e.target.value }));
                }}
              />
            ) : (
              <Input
                id={`shop-${key}`}
                type={type ?? "text"}
                placeholder={placeholder}
                value={values[key]}
                onChange={(e) => {
                  mutation.reset();
                  setDraft((d) => ({ ...d, [key]: e.target.value }));
                }}
              />
            )}
          </div>
        ))}
      </section>

      {apiError && (
        <p role="alert" className="text-sm text-red-600">
          {apiError}
        </p>
      )}

      <div className="flex justify-end">
        <Button
          type="submit"
          disabled={mutation.isPending || changed.length === 0}
          className="gap-2 bg-[#277475] text-white hover:bg-[#234d32]"
        >
          {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          Enregistrer
        </Button>
      </div>
    </form>
  );
}
