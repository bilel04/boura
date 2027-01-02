"use client";

import { Header } from "@/components/shared/Header/Header";
import { EmptyState, ListSkeleton, ListError } from "@/components/shared/LoadState";
import { SHOP_LABELS, SHOPS } from "@/components/shared/ShopSelect";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";
import { useShopInfo } from "@/queries/shop-info";
import { useZones } from "@/queries/slots";
import type { DeliveryZone } from "@/types";
import { Check, EyeOff, Plus, Store, X } from "lucide-react";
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
        {/* Une boutique sans zone n'a pas de groupe */}
        {SHOPS.map((group) => {
          const rows = zones.data?.filter((zone) => zone.shop === group) ?? [];
          if (!rows.length) return null;
          return (
            <section key={group} aria-labelledby={`zones-${group}`} className="overflow-hidden rounded-2xl border bg-card">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b bg-rose-soft/60 px-4 py-3">
                <h2 id={`zones-${group}`} className="flex items-center gap-2 font-semibold">
                  <Store aria-hidden className="size-4" />
                  Préparées à {SHOP_LABELS[group]}
                </h2>
                {group === hidden && (
                  <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <EyeOff aria-hidden className="size-4" />
                    Boutique fermée au public
                  </p>
                )}
              </div>
              <table aria-labelledby={`zones-${group}`} className="block w-full text-left text-sm lg:table">
                <thead className="sr-only">
                  <tr>
                    <th scope="col">Zone</th>
                    <th scope="col">Frais</th>
                    <th scope="col">État</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody className="block lg:table-row-group">
                  {rows.map((zone) => (
                    <tr key={zone.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-b p-4 last:border-b-0 lg:table-row lg:p-0">
                      <th scope="row" className="min-w-0 break-words font-semibold lg:w-2/5 lg:px-4 lg:py-3">{zone.name}</th>
                      <td className="text-right font-semibold text-primary tabular-nums lg:px-4 lg:py-3 lg:text-left">
                        {formatPrice(zone.price)}
                        {zone.price === 0 && <span className="font-normal text-muted-foreground"> · gratuit</span>}
                      </td>
                      <td className="lg:px-4 lg:py-3">
                        {!zone.isActive ? (
                          <Badge tone="mauve" icon={X} size="sm">Désactivée</Badge>
                        ) : group === hidden ? (
                          <Badge tone="ochre" icon={EyeOff} size="sm">Masquée</Badge>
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
            </section>
          );
        })}
      </main>
      {editing && zones.data && (
        <ZoneSheet zone={editing.zone} zones={zones.data} closedShop={hidden} triggerRef={opener} onClose={() => setEditing(undefined)} />
      )}
    </>
  );
}
