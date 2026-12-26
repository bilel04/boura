"use client";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { OrderStatusBadge } from "@/components/shared/Order/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatMoment, formatPrice } from "@/lib/format";
import { useDashboardStats } from "@/queries/orders";
import type { DashboardStats, WeeklySale } from "@/types";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUp, TriangleAlert } from "lucide-react";
import { useRef, useState } from "react";

const DailyPaymentsModal = dynamic(
  () =>
    import("@/components/shared/Order/DailyPaymentsModal").then(
      (module) => module.DailyPaymentsModal,
    ),
  { ssr: false },
);

const chartAmount = new Intl.NumberFormat("fr-FR", {
  maximumFractionDigits: 3,
});

function WeeklySales({ days }: { days: WeeklySale[] }) {
  const max = Math.max(0, ...days.map((day) => day.revenue));
  const total =
    days.reduce((sum, day) => sum + Math.round(day.revenue * 1000), 0) / 1000;
  const first = days.at(0);
  const last = days.at(-1);

  return (
    <section
      className="min-w-0 rounded-2xl border bg-card p-4 sm:p-5"
      aria-labelledby="weekly-sales"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="weekly-sales" className="font-heading text-xl text-primary">
          Ventes de la semaine
        </h2>
        {first && last && (
          <p className="hidden text-sm text-muted-foreground sm:block">
            {formatDate(first.date + "T12:00:00", "d MMM")} –{" "}
            {formatDate(last.date + "T12:00:00", "d MMM")} ·{" "}
            <strong className="text-primary">{formatPrice(total)}</strong>{" "}
            encaissés
          </p>
        )}
      </div>
      <ul
        aria-label="Encaissements sur sept jours"
        className="mt-4 grid grid-cols-7 gap-1.5 sm:mt-9 sm:gap-4"
      >
        {days.map((day) => (
          <li
            key={day.date}
            aria-current={day.date === last?.date ? "date" : undefined}
            className="flex min-w-0 flex-col items-center gap-1.5"
          >
            <span className="sr-only">
              {formatDate(day.date + "T12:00:00", "EEEE d MMMM")} ·{" "}
              {formatPrice(day.revenue)}
            </span>
            <div
              className="flex h-20 w-full max-w-14 items-end sm:h-28"
              aria-hidden
            >
              <div
                className={`relative w-full rounded-t-full ${day.date === last?.date ? "bg-primary" : "bg-primary/35"}`}
                style={{
                  height: `${max > 0 ? Math.max(0, day.revenue / max) * 100 : 0}%`,
                }}
              >
                <span className="absolute bottom-full left-1/2 mb-1 hidden -translate-x-1/2 whitespace-nowrap text-xs text-muted-foreground tabular-nums sm:block">
                  {chartAmount.format(day.revenue)}
                </span>
              </div>
            </div>
            <span
              aria-hidden
              className={`text-xs ${day.date === last?.date ? "font-semibold text-primary" : "text-muted-foreground"}`}
            >
              {day.day.replace(/\.$/, "")}
              <span className="hidden sm:inline">
                {" "}
                {Number(day.date.slice(-2))}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function RecentOrders({ orders }: { orders: DashboardStats["recentOrders"] }) {
  return (
    <section
      className="min-w-0 lg:rounded-2xl lg:border lg:bg-card"
      aria-labelledby="recent-orders"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 lg:mb-0 lg:px-5 lg:py-2">
        <h2 id="recent-orders" className="font-heading text-xl text-primary">
          Commandes récentes
        </h2>
        <Button asChild variant="link" className="min-h-11 px-0">
          <Link href="/orders">
            Toutes les commandes
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </Button>
      </div>
      {orders.length === 0 ? (
        <p className="border-t p-6 text-center text-sm text-muted-foreground">
          Aucune commande récente.
        </p>
      ) : (
        <>
          <ul
            aria-label="Commandes récentes sur mobile"
            className="grid gap-2.5 lg:hidden"
          >
            {orders.map((order) => (
              <li key={order.id}>
                <Link
                  href={`/orders/${order.id}`}
                  className="grid min-h-11 gap-2 rounded-xl border bg-card p-3 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="flex flex-wrap justify-between gap-2">
                    <p className="break-words font-semibold">
                      {order.customerName}
                    </p>
                    <span className="font-semibold text-primary tabular-nums">
                      {order.status === "DRAFT" ? "≈ " : ""}
                      {formatPrice(order.finalAmount ?? order.totalAmount)}
                    </span>
                  </div>
                  <p className="break-words text-sm text-muted-foreground">
                    {order.orderNumber} · {order.customerPhone} ·{" "}
                    {formatMoment(order.createdAt)}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <OrderStatusBadge status={order.status} />
                    <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
                      Ouvrir <ArrowRight aria-hidden className="size-4" />
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Référence
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Client
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Date
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">
                    Montant
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Statut
                  </th>
                  <th scope="col">
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td className="whitespace-nowrap px-4 font-semibold text-primary">
                      {order.orderNumber}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{order.customerName}</p>
                      <p className="text-xs text-muted-foreground">
                        {order.customerPhone}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                      {formatMoment(order.createdAt)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums">
                      {order.status === "DRAFT" ? "≈ " : ""}
                      {formatPrice(order.finalAmount ?? order.totalAmount)}
                    </td>
                    <td className="px-4 py-3">
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className="pr-3">
                      <Button
                        asChild
                        variant="ghost"
                        className="size-11 rounded-full text-primary"
                      >
                        <Link
                          href={`/orders/${order.id}`}
                          aria-label={`Ouvrir la commande ${order.orderNumber}`}
                        >
                          <ArrowRight aria-hidden className="size-4" />
                        </Link>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

/** Un compteur qui ouvre la liste des commandes déjà filtrée : toute la carte est cliquable. */
function ListKpi({ label, value, hint, href, action, className }: {
  readonly label: string;
  readonly value: number;
  readonly hint: string;
  readonly href: string;
  readonly action: string;
  readonly className: string;
}) {
  return (
    <div className={`relative min-w-0 bg-card p-4 has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-inset hover:bg-muted/50 ${className}`}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-heading text-2xl text-primary tabular-nums">{value}</dd>
      <dd className="mt-2 text-sm text-muted-foreground">
        <Link href={href} aria-label={action} className="inline-flex items-center gap-1 outline-none after:absolute after:inset-0">
          {hint} <ArrowRight aria-hidden className="size-3.5" />
        </Link>
      </dd>
    </div>
  );
}

export default function DashboardPage() {
  const query = useDashboardStats();
  const [showRevenue, setShowRevenue] = useState(false);
  const revenueTrigger = useRef<HTMLButtonElement>(null);
  const stats = query.data;
  const difference = stats?.today.orderDelta;
  const TrendIcon = difference && difference > 0 ? ArrowUp : ArrowDown;

  return (
    <main className="min-w-0 space-y-3 bg-herbier-canvas px-4 pt-2 pb-6 sm:px-6">
      {query.isPending ? (
        <div
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"
          role="status"
          aria-label="Chargement du tableau de bord"
        >
          {[0, 1, 2, 3, 4].map((key) => (
            <Skeleton key={key} className="h-28 rounded-xl" />
          ))}
          <Skeleton className="h-52 sm:col-span-2 xl:col-span-5" />
        </div>
      ) : query.isError ? (
        <section className="rounded-xl border bg-card p-6">
          <p role="alert">Impossible de charger le tableau de bord.</p>
          <Button
            type="button"
            variant="outline"
            className="mt-3 min-h-11 rounded-full"
            onClick={() => query.refetch()}
          >
            Réessayer
          </Button>
        </section>
      ) : (
        stats && (
          <>
            <dl className="grid grid-cols-2 gap-2.5 [&>div]:rounded-xl [&>div]:border xl:grid-cols-5 xl:gap-px xl:overflow-hidden xl:rounded-xl xl:border xl:bg-border xl:[&>div]:rounded-none xl:[&>div]:border-0">
              <div className="col-span-2 min-w-0 bg-[var(--secondary-container)] p-4 xl:order-2 xl:col-span-1">
                <dt className="text-sm text-muted-foreground">
                  Revenus du jour
                </dt>
                <dd className="mt-1 font-heading text-4xl text-primary tabular-nums">
                  {formatPrice(stats.today.revenue).replace(/ TND$/, "")}
                  <span className="text-base"> TND</span>
                </dd>
                <dd>
                  <Button
                    type="button"
                    variant="link"
                    className="h-auto min-h-11 justify-start whitespace-normal px-0 text-left"
                    ref={revenueTrigger}
                    onClick={() => setShowRevenue(true)}
                  >
                    Voir le détail des revenus{" "}
                    <ArrowRight aria-hidden className="size-4" />
                  </Button>
                </dd>
              </div>
              <div className="min-w-0 bg-card p-4 xl:order-1">
                <dt className="text-sm text-muted-foreground">
                  Commandes du jour
                </dt>
                <dd className="mt-1 font-heading text-2xl text-primary tabular-nums">
                  {stats.today.count}
                </dd>
                {difference !== undefined && (
                  <dd
                    className={`mt-2 flex items-center gap-1 text-sm ${difference > 0 ? "text-primary" : "text-muted-foreground"}`}
                  >
                    {difference !== 0 && (
                      <TrendIcon aria-hidden className="size-4 shrink-0" />
                    )}
                    {difference === 0
                      ? "Autant qu’hier"
                      : `${Math.abs(difference)} de ${difference > 0 ? "plus" : "moins"} qu’hier`}
                  </dd>
                )}
              </div>
              <ListKpi label="En attente" value={stats.pending} hint="À confirmer"
                href="/orders?status=PENDING" action="Voir les commandes en attente" className="xl:order-3" />
              <ListKpi label="À livrer aujourd’hui" value={stats.toDeliverToday} hint="Commandes"
                href="/orders?delivery=today&todo=1" action="Voir les commandes du jour" className="xl:order-4" />
              <div
                className={`min-w-0 p-4 xl:order-5 xl:bg-card ${stats.lowStockCount > 0 ? "bg-amber-50" : "bg-card"}`}
              >
                <dt className="text-sm text-muted-foreground">Stock faible</dt>
                <dd
                  className={`mt-1 font-heading text-2xl tabular-nums ${stats.lowStockCount > 0 ? "text-tertiary" : "text-primary"}`}
                >
                  {stats.lowStockCount}
                </dd>
                <dd>
                  {stats.lowStockCount > 0 ? (
                    <Link href="/inventory?lowStock=true" className="mt-1 inline-flex min-h-11 items-center rounded-full">
                      <Badge tone="ochre" icon={TriangleAlert} size="sm">À réapprovisionner</Badge>
                    </Link>
                  ) : (
                    <span className="mt-2 block text-sm text-muted-foreground">
                      Aucune alerte
                    </span>
                  )}
                </dd>
              </div>
            </dl>
            <WeeklySales days={stats.weeklySales} />
            <RecentOrders orders={stats.recentOrders} />
            {showRevenue && (
              <DailyPaymentsModal
                open
                date={stats.today.date}
                triggerRef={revenueTrigger}
                onOpenChange={setShowRevenue}
              />
            )}
          </>
        )
      )}
    </main>
  );
}
