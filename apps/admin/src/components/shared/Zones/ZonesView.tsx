"use client";

import { Header } from "@/components/shared/Header/Header";
import { EmptyState, ListSkeleton, ListError } from "@/components/shared/LoadState";
import { SHOP_LABELS } from "@/components/shared/ShopSelect";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";
import { useShopInfo } from "@/queries/shop-info";
import { useZones } from "@/queries/slots";
import type { DeliveryZone } from "@/types";
import { Check, EyeOff, Plus, X } from "lucide-react";
import { useRef, useState } from "react";
import { ZoneSheet } from "./ZoneSheet";

export function ZonesView() {
  const zones = useZones();
  const shop = useShopInfo();
  const [editing, setEditing] = useState<{ zone?: DeliveryZone }>();
  const opener = useRef<HTMLButtonElement>(null);
  // Une boutique fermée au public : ses zones ne sont pas proposées, même actives
  const hidden = shop.data && shop.data.houmtSoukActive !== "true" ? "HOUMT_SOUK" : null;

  function open(button: HTMLButtonElement, zone?: DeliveryZone) {
    opener.current = button;
    setEditing({ zone });
  }

  const add = (
    <Button type="button" className="min-h-11 rounded-full" onClick={(event) => open(event.currentTarget)}>
      <Plus aria-hidden />
      Ajouter une zone
    </Button>
  );

  return (
    <>
      <Header title="Zones de livraison" />
      <main className="grid content-start gap-3 bg-herbier-canvas px-4 pt-2 pb-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">Frais ajoutés à la commande</p>
          {zones.data && zones.data.length > 0 && add}
        </div>
        {zones.isPending && <ListSkeleton label="Chargement des zones" />}
        {zones.isError && <ListError title="Impossible de charger les zones" onRetry={() => void zones.refetch()} />}
        {zones.data && !zones.data.length && (
          <EmptyState title="Aucune zone" text="Sans zone, le site ne peut pas proposer la livraison.">
            {add}
          </EmptyState>
        )}
        {zones.data && zones.data.length > 0 && (
          <table className="block w-full text-left text-sm lg:table lg:overflow-hidden lg:rounded-2xl lg:border lg:bg-card">
            <thead className="sr-only lg:not-sr-only">
              <tr className="border-b">
                <th scope="col" className="px-4 py-3 font-medium">Zone</th>
                <th scope="col" className="px-4 py-3 font-medium">Frais</th>
                <th scope="col" className="px-4 py-3 font-medium">État</th>
                <th scope="col" className="px-4 py-3"><span className="sr-only">Action</span></th>
              </tr>
            </thead>
            <tbody className="grid gap-3 lg:table-row-group">
              {zones.data.map((zone) => (
                <tr key={zone.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-2xl border bg-card p-4 lg:table-row lg:rounded-none lg:border-0 lg:border-b lg:p-0 lg:last:border-b-0">
                  <th scope="row" className="min-w-0 break-words font-semibold lg:px-4 lg:py-3">
                    {zone.name}
                    <span className="block text-xs font-normal text-muted-foreground">Préparée à {SHOP_LABELS[zone.shop]}</span>
                  </th>
                  <td className="text-right font-semibold text-primary tabular-nums lg:px-4 lg:py-3 lg:text-left">{formatPrice(zone.price)}</td>
                  <td className="lg:px-4 lg:py-3">
                    {!zone.isActive ? (
                      <Badge tone="mauve" icon={X} size="sm">Désactivée</Badge>
                    ) : zone.shop === hidden ? (
                      <>
                        <Badge tone="ochre" icon={EyeOff} size="sm">Masquée</Badge>
                        <span className="block text-xs text-muted-foreground">Boutique fermée au public</span>
                      </>
                    ) : (
                      <Badge tone="teal" icon={Check} size="sm">Proposée</Badge>
                    )}
                  </td>
                  <td className="text-right lg:px-4 lg:py-3">
                    <Button type="button" variant="outline" className="min-h-11 rounded-full" aria-label={`Modifier · ${zone.name}`} onClick={(event) => open(event.currentTarget, zone)}>
                      Modifier
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </main>
      {editing && zones.data && (
        <ZoneSheet zone={editing.zone} zones={zones.data} triggerRef={opener} onClose={() => setEditing(undefined)} />
      )}
    </>
  );
}
