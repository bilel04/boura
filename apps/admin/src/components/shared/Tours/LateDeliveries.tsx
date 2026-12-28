"use client";

import { MoveOrder } from "@/components/shared/Order/MoveOrder";
import { OrderStatusBadge } from "@/components/shared/Order/StatusBadge";
import { Button } from "@/components/ui/button";
import { addDaysTo } from "@/lib/format";
import { orderKeys } from "@/queries/orders";
import { ordersService } from "@/services/orders";
import type { Shop } from "@/types";
import { useQuery } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

const fullDay = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });

/**
 * Les livraisons d’un jour passé, ni livrées ni annulées. Aucune tournée ne les
 * prend tant qu’elles ne sont pas reportées.
 */
export function LateDeliveries({ shop, today }: { readonly shop: Shop; readonly today: string }) {
  const late = useQuery({
    // Sous la clé des commandes : un report la relit aussitôt
    queryKey: [...orderKeys.all, "late", shop, today],
    queryFn: () => ordersService.getOrders({ toDeliver: true, shop, deliveryDateTo: addDaysTo(today, -1), limit: 50 }),
    staleTime: 0,
    refetchInterval: 30_000,
  });

  if (late.isError) {
    return <p role="alert" className="text-sm text-destructive">Impossible de vérifier les livraisons en retard.</p>;
  }
  if (!late.data?.total) return null;

  // La plus ancienne d’abord : c’est celle qui attend depuis le plus longtemps
  const orders = [...late.data.data].sort((a, b) => String(a.deliveryDate).localeCompare(String(b.deliveryDate)));

  return (
    <section aria-label="Livraisons en retard" className="space-y-3 rounded-2xl border border-destructive/40 bg-card p-4">
      <div>
        <h2 className="flex items-center gap-2 font-heading text-lg text-destructive">
          <TriangleAlert aria-hidden className="size-5 shrink-0" />
          En retard ({late.data.total})
        </h2>
        <p className="text-sm text-muted-foreground">
          Reportez-les pour les confier à un livreur. Déjà remise ou abandonnée ? Ouvrez la fiche.
        </p>
      </div>
      <ul className="divide-y">
        {orders.map((order) => (
          <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2">
                <span className="text-base font-semibold">
                  {[`n° ${order.orderNumber.split("-").at(-1)}`, order.deliveryZone].filter(Boolean).join(" · ")}
                </span>
                <OrderStatusBadge status={order.status} size="sm" />
              </p>
              <p className="text-muted-foreground">
                {order.customerName} · prévue {fullDay.format(new Date(String(order.deliveryDate).slice(0, 10)))}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="ghost" className="min-h-11 rounded-full text-primary">
                <Link href={`/orders/${order.id}`}>Voir la fiche</Link>
              </Button>
              <MoveOrder
                order={order}
                label="Reporter à aujourd’hui"
                onMoved={() => toast.info("Pas d’e-mail : prévenez le client depuis la fiche de la commande.")}
              />
            </div>
          </li>
        ))}
      </ul>
      {late.data.total > orders.length && (
        <p className="text-sm text-muted-foreground">
          {late.data.total - orders.length} autres : voir le filtre « À livrer » des commandes.
        </p>
      )}
    </section>
  );
}
