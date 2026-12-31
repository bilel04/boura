"use client";

import { FieldError } from "@/components/shared/FieldError";
import { Notice } from "@/components/shared/Notice";
import { FormSheet } from "@/components/shared/FormSheet";
import { SHOP_LABELS, ShopSelect } from "@/components/shared/ShopSelect";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ApiError } from "@/lib/api/axios";
import { useCatalogMutation } from "@/queries/slots";
import { zonesService } from "@/services/slots";
import type { DeliveryZone, Shop } from "@/types";
import { Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent, type RefObject } from "react";
import { toast } from "sonner";

const input = "min-h-11 w-full rounded-lg border border-input bg-card px-3 py-2 text-foreground aria-invalid:border-destructive";
const DUPLICATE = "Une zone porte déjà ce nom";

const AMOUNT = /^\d+([.,]\d+)?$/;
const amountOf = (raw: string) => Number(raw.trim().replace(",", "."));
const twoDecimals = (amount: number) => amount.toFixed(2).replace(".", ",");
/** Le tarif tel que la page Livraison du site l'écrit. */
const sitePrice = (amount: number) => `${amount.toFixed(3).replace(".", ",")} TND`;

/**
 * L'API garde deux décimales. Au-delà, sur le texte saisi et non sur le nombre,
 * on propose les deux montants voisins : rien n'est arrondi à la place de la personne.
 */
function neighbours(raw: string) {
  const [, kept] = /^(\d+[.,]\d{2})\d*[1-9]\d*$/.exec(raw.trim()) ?? [];
  if (!kept) return undefined;
  const cents = Math.round(amountOf(kept) * 100);
  return [twoDecimals(cents / 100), twoDecimals((cents + 1) / 100)] as const;
}

export function ZoneSheet({ zone, zones, closedShop, triggerRef, onClose }: {
  /** Absente : une nouvelle zone. */
  readonly zone?: DeliveryZone;
  readonly zones: DeliveryZone[];
  /** Boutique fermée au public : le site ne montre pas ses zones. */
  readonly closedShop: Shop | null;
  readonly triggerRef: RefObject<HTMLButtonElement | null>;
  readonly onClose: () => void;
}) {
  const [name, setName] = useState(zone?.name ?? "");
  const [price, setPrice] = useState(zone ? twoDecimals(zone.price) : "");
  const [active, setActive] = useState(zone?.isActive ?? true);
  const [shop, setShop] = useState<Shop>(zone?.shop ?? "MIDOUN");
  const [submitted, setSubmitted] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const save = useCatalogMutation(() => {
    const dto = { name: name.trim(), price: amountOf(price), isActive: active, shop };
    return zone ? zonesService.update(zone.id, dto) : zonesService.create(dto);
  });

  const taken = zones.some((one) => one.id !== zone?.id && one.name.trim().toLowerCase() === name.trim().toLowerCase());
  const refused = save.error instanceof ApiError && save.error.statusCode === 409;
  const nameError = refused || (submitted && taken)
    ? DUPLICATE
    : submitted && !name.trim()
      ? "Indiquez le nom de la zone"
      : undefined;
  const choices = neighbours(price);
  const valid = AMOUNT.test(price.trim()) && !choices;
  // Trop de décimales se dit dès la saisie ; le reste, à l'enregistrement
  const priceError = choices
    ? `${price.trim()} n'est pas possible : deux décimales au plus. Choisissez ${choices[0]} ou ${choices[1]}.`
    : submitted && !price.trim()
      ? "Indiquez les frais, 0 si gratuit."
      : submitted && !valid
        ? "Saisissez un montant, par exemple 7,50."
        : undefined;

  function send() {
    save.mutate(undefined, {
      onSuccess: () => {
        toast.success(zone ? "Zone enregistrée" : "Zone ajoutée");
        onClose();
      },
    });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (!name.trim() || taken || !valid || save.isPending) return;
    if (zone?.isActive && !active) setConfirming(true);
    else send();
  }

  return (
    <>
      <FormSheet
        title={zone ? "Modifier la zone" : "Nouvelle zone"}
        description="Les commandes déjà prises gardent leur prix."
        pending={save.isPending}
        triggerRef={triggerRef}
        onClose={onClose}
        onSubmit={submit}
        footer={
          <>
            {/* Dans la fiche : un message temporaire passerait dessous */}
            {save.isError && !refused && <Notice tone="red" className="w-full">{save.error.message}</Notice>}
            <Button type="submit" className="min-h-11 flex-1 rounded-full" disabled={save.isPending}>
              {zone ? "Enregistrer" : "Ajouter la zone"}
            </Button>
          </>
        }
      >
        <div className="grid gap-1.5 text-sm font-medium">
          <label className="grid gap-1.5">
            Nom
            <input
              className={input}
              placeholder="Ex. Aghir"
              maxLength={100}
              aria-invalid={Boolean(nameError)}
              aria-describedby={nameError ? "zone-name-error" : undefined}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                save.reset();
              }}
            />
          </label>
          <FieldError id="zone-name-error">{nameError}</FieldError>
        </div>
        <div className="grid gap-1.5 text-sm font-medium">
          <label className="grid gap-1.5">
            Frais (TND)
            <input
              className={input}
              inputMode="decimal"
              placeholder="0,00"
              aria-invalid={Boolean(priceError)}
              aria-describedby={priceError ? "zone-price-error" : "zone-price-help"}
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
          </label>
          <FieldError id="zone-price-error">{priceError}</FieldError>
          {!priceError && (
            <span id="zone-price-help" className="font-normal text-muted-foreground">
              Saisissez 7,50 pour 7,500 TND. 0 = gratuit.
            </span>
          )}
          {choices && (
            <div className="flex flex-wrap gap-2">
              {choices.map((choice) => (
                <Button key={choice} type="button" variant="outline" className="min-h-11 rounded-full px-6 tabular-nums" onClick={() => setPrice(choice)}>
                  {choice}
                </Button>
              ))}
            </div>
          )}
        </div>
        <ShopSelect label="Préparée à" value={shop} onChange={setShop} />
        <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-medium">
          Proposée sur le site
          <span className="flex items-center gap-2">
            <Switch checked={active} onCheckedChange={setActive} />
            <span aria-hidden className="font-normal text-muted-foreground">{active ? "Oui" : "Non"}</span>
          </span>
        </label>
        <section aria-labelledby="zone-preview-title" className="overflow-hidden rounded-xl border text-sm">
          <h3 id="zone-preview-title" className="flex items-center gap-2 bg-muted px-3 py-2 font-medium">
            <Eye aria-hidden className="size-4" />
            Sur la page Livraison du site
          </h3>
          {!active || shop === closedShop ? (
            <p className="flex gap-2 px-3 py-3 text-muted-foreground">
              <EyeOff aria-hidden className="mt-0.5 size-4 shrink-0" />
              {active
                ? `Masquée : la boutique de ${SHOP_LABELS[shop]} est fermée au public.`
                : "Désactivée : le client ne la verra pas."}
            </p>
          ) : (
            <p className="flex justify-between gap-3 px-3 py-3">
              <span className="min-w-0 break-words">{name.trim() || "Nom de la zone"}</span>
              <span className="shrink-0 font-semibold text-primary tabular-nums">
                {valid ? sitePrice(amountOf(price)) : "…"}
              </span>
            </p>
          )}
        </section>
      </FormSheet>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogTitle>Désactiver {zone?.name} ?</AlertDialogTitle>
          <AlertDialogDescription>
            Le site ne la proposera plus. Les commandes déjà prises ne changent pas.
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11 rounded-full">Garder</AlertDialogCancel>
            <AlertDialogAction className="min-h-11 rounded-full" onClick={send}>Désactiver</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
