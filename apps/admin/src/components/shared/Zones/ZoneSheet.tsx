"use client";

import { FieldError } from "@/components/shared/FieldError";
import { Notice } from "@/components/shared/Notice";
import { PaymentSheet } from "@/components/shared/Order/PaymentSheet";
import { ShopSelect } from "@/components/shared/ShopSelect";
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
import { useState, type FormEvent, type RefObject } from "react";
import { toast } from "sonner";

const input = "min-h-11 w-full rounded-lg border border-input bg-card px-3 py-2 text-foreground aria-invalid:border-destructive";
const DUPLICATE = "Une zone porte déjà ce nom";

const amountOf = (raw: string) => Number(raw.trim().replace(",", "."));

/** L'API garde deux décimales : une troisième serait arrondie sans le dire. */
function feeError(raw: string) {
  if (!raw.trim()) return "Indiquez les frais, 0 si gratuit";
  if (!/^\d+([.,]\d+)?$/.test(raw.trim())) return "Saisissez un montant, ex. 7,500";
  if (Math.abs(amountOf(raw) * 100 - Math.round(amountOf(raw) * 100)) > 1e-6) return "Deux décimales au plus, ex. 7,500";
}

export function ZoneSheet({ zone, zones, triggerRef, onClose }: {
  /** Absente : une nouvelle zone. */
  readonly zone?: DeliveryZone;
  readonly zones: DeliveryZone[];
  readonly triggerRef: RefObject<HTMLButtonElement | null>;
  readonly onClose: () => void;
}) {
  const [name, setName] = useState(zone?.name ?? "");
  const [price, setPrice] = useState(zone ? zone.price.toFixed(3).replace(".", ",") : "");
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
  const priceError = submitted ? feeError(price) : undefined;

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
    if (!name.trim() || taken || feeError(price) || save.isPending) return;
    if (zone?.isActive && !active) setConfirming(true);
    else send();
  }

  return (
    <>
      <PaymentSheet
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
              placeholder="0,000"
              aria-invalid={Boolean(priceError)}
              aria-describedby={priceError ? "zone-price-error" : undefined}
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
          </label>
          <FieldError id="zone-price-error">{priceError}</FieldError>
        </div>
        <ShopSelect label="Préparée à" value={shop} onChange={setShop} />
        <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-medium">
          Proposée sur le site
          <Switch checked={active} onCheckedChange={setActive} />
        </label>
      </PaymentSheet>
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
