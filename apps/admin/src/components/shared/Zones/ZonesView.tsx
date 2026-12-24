"use client";

import { ShopSelect } from "@/components/shared/ShopSelect";
import { Header } from "@/components/shared/Header/Header";
import { Button } from "@/components/ui/button";
import { useCatalogMutation, useZones } from "@/queries/slots";
import { zonesService } from "@/services/slots";
import type { DeliveryZone, Shop } from "@/types";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

const input = "min-h-11 w-full rounded-lg border border-herbier-field bg-background px-3 py-2 text-foreground";

function ZoneForm({ zone }: { readonly zone?: DeliveryZone }) {
  const [name, setName] = useState(zone?.name ?? "");
  const [price, setPrice] = useState(zone ? String(zone.price) : "");
  const [active, setActive] = useState(zone?.isActive ?? true);
  const [shop, setShop] = useState<Shop>(zone?.shop ?? "MIDOUN");
  const save = useCatalogMutation(() => {
    const dto = { name: name.trim(), price: Number(price), isActive: active, shop };
    return zone ? zonesService.update(zone.id, dto) : zonesService.create(dto);
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      await save.mutateAsync(undefined);
      toast.success(zone ? "Zone enregistrée" : "Zone ajoutée");
      if (!zone) {
        setName("");
        setPrice("");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Enregistrement impossible");
    }
  }

  return (
    <form
      onSubmit={submit}
      aria-label={zone ? `Zone ${zone.name}` : "Nouvelle zone"}
      className="grid items-end gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_8rem_10rem_auto_auto]"
    >
      <label className="grid gap-1.5 text-sm font-medium">
        {zone ? "Nom" : "Nouvelle zone"}
        <input className={input} required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="grid gap-1.5 text-sm font-medium">
        Prix (TND)
        <input className={input} type="number" required min="0" step="0.001" value={price} onChange={(e) => setPrice(e.target.value)} />
      </label>
      <ShopSelect label="Préparée à" value={shop} onChange={setShop} />
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
        Proposée
      </label>
      <Button type="submit" className="min-h-11 rounded-full" disabled={save.isPending}>
        {zone ? "Enregistrer" : "Ajouter"}
      </Button>
    </form>
  );
}

export function ZonesView() {
  const zones = useZones();
  return (
    <>
      <Header title="Zones de livraison" />
      <main className="grid gap-3 bg-herbier-canvas px-4 pt-2 pb-6 sm:px-6">
        {zones.isPending && <p>Chargement…</p>}
        {zones.isError && (
          <Button variant="outline" onClick={() => void zones.refetch()}>Recharger les zones</Button>
        )}
        {zones.data?.map((zone) => (
          <ZoneForm key={`${zone.id}-${zone.updatedAt}`} zone={zone} />
        ))}
        {zones.data && <ZoneForm />}
      </main>
    </>
  );
}
