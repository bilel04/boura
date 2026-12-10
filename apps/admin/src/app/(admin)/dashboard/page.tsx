"use client";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { OrderStatusBadge } from "@/components/shared/Order/StatusBadge";
import { formatDate, formatPrice } from "@/lib/format";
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

const orderTime = new Intl.DateTimeFormat("fr-TN", {
  timeZone: "Africa/Tunis",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

function WeeklySales({ days }: { days: WeeklySale[] }) {
  const max = Math.max(0, ...days.map((day) => day.revenue));
  const total =
    days.reduce((sum, day) => sum + Math.round(day.revenue * 100), 0) / 100;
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
          <p className="text-sm text-muted-foreground">
            {formatDate(first.date + "T12:00:00", "d MMM")} –{" "}
            {formatDate(last.date + "T12:00:00", "d MMM")} ·{" "}
            <strong className="text-primary">{formatPrice(total)}</strong>{" "}
            encaissés
          </p>
        )}
      </div>
      <ul
        aria-label="Encaissements sur sept jours"
        className="mt-5 grid grid-cols-7 gap-1.5 sm:gap-4"
      >
        {days.map((day) => (
          <li
            key={day.date}
            aria-current={day.date === last?.date ? "date" : undefined}
            className="flex min-w-0 flex-col items-center gap-2"
          >
            <span className="sr-only">
              {formatDate(day.date + "T12:00:00", "EEEE d MMMM")} ·{" "}
              {formatPrice(day.revenue)}
            </span>
            <div
              className="flex h-24 w-full max-w-24 items-end border-b sm:h-32"
              aria-hidden
            >
              <div
                className={`w-full rounded-t-xl ${day.date === last?.date ? "bg-primary" : "bg-primary/40"}`}
                style={{
                  height: `${max > 0 ? Math.max(0, day.revenue / max) * 100 : 0}%`,
                }}
              />
            </div>
            <span
              aria-hidden
              className={`text-xs ${day.date === last?.date ? "font-semibold text-primary" : "text-muted-foreground"}`}
            >
              {day.day}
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
      className="min-w-0 rounded-2xl border bg-card"
      aria-labelledby="recent-orders"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 p-4 sm:p-5">
        <h2 id="recent-orders" className="font-heading text-xl text-primary">
          Commandes récentes
        </h2>
        <Button asChild variant="outline" className="min-h-11 rounded-full">
          <Link href="/orders">Toutes les commandes</Link>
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
            className="divide-y border-t lg:hidden"
          >
            {orders.map((order) => (
              <li key={order.id} className="p-4">
                <Link
                  href={`/orders/${order.id}`}
                  className="grid min-h-11 gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
                    {orderTime.format(new Date(order.createdAt))}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <OrderStatusBadge status={order.status} />
                    <span className="text-sm font-medium text-primary">
                      Ouvrir
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto border-t lg:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/60">
                <tr>
                  {["Référence", "Client", "Date", "Montant", "Statut"].map(
                    (label) => (
                      <th
                        key={label}
                        scope="col"
                        className="px-4 py-3 font-medium"
                      >
                        {label}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody className="divide-y">
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td className="px-4">
                      <Link
                        href={`/orders/${order.id}`}
                        className="inline-flex min-h-11 items-center whitespace-nowrap font-medium text-primary underline-offset-4 hover:underline"
                      >
                        {order.orderNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{order.customerName}</p>
                      <p className="text-xs text-muted-foreground">
                        {order.customerPhone}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                      {orderTime.format(new Date(order.createdAt))}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums">
                      {order.status === "DRAFT" ? "≈ " : ""}
                      {formatPrice(order.finalAmount ?? order.totalAmount)}
                    </td>
                    <td className="px-4 py-3">
                      <OrderStatusBadge status={order.status} />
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

export default function DashboardPage() {
  const query = useDashboardStats();
  const [showRevenue, setShowRevenue] = useState(false);
  const revenueTrigger = useRef<HTMLButtonElement>(null);
  const stats = query.data;
  const difference = stats?.today.orderDelta;
  const TrendIcon = difference && difference > 0 ? ArrowUp : ArrowDown;

  return (
    <main className="min-w-0 space-y-5 bg-herbier-canvas p-4 sm:p-6">
      {stats?.today.date && (
        <p className="text-sm text-muted-foreground md:hidden">
          {formatDate(stats.today.date + "T12:00:00", "EEEE d MMMM yyyy")}
        </p>
      )}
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
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border xl:grid-cols-5">
              <div className="col-span-2 min-w-0 bg-[var(--secondary-container)] p-4 xl:order-2 xl:col-span-1">
                <dt className="text-sm text-muted-foreground">
                  Revenus du jour
                </dt>
                <dd className="mt-1 font-heading text-2xl text-primary tabular-nums">
                  {formatPrice(stats.today.revenue)}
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
              <div className="min-w-0 bg-card p-4 xl:order-3">
                <dt className="text-sm text-muted-foreground">En attente</dt>
                <dd className="mt-1 font-heading text-2xl text-primary tabular-nums">
                  {stats.pending}
                </dd>
                <dd className="mt-2 text-sm text-muted-foreground">
                  À confirmer
                </dd>
              </div>
              <div className="min-w-0 bg-card p-4 xl:order-4">
                <dt className="text-sm text-muted-foreground">
                  À livrer aujourd’hui
                </dt>
                <dd className="mt-1 font-heading text-2xl text-primary tabular-nums">
                  {stats.toDeliverToday}
                </dd>
              </div>
              <div className="min-w-0 bg-card p-4 xl:order-5">
                <dt className="text-sm text-muted-foreground">Stock faible</dt>
                <dd
                  className={`mt-1 font-heading text-2xl tabular-nums ${stats.lowStockCount > 0 ? "text-tertiary" : "text-primary"}`}
                >
                  {stats.lowStockCount}
                </dd>
                <dd>
                  {stats.lowStockCount > 0 ? (
                    <Button
                      asChild
                      variant="link"
                      className="h-auto min-h-11 justify-start gap-1 whitespace-normal px-0 text-left text-xs text-tertiary"
                    >
                      <Link href="/inventory?lowStock=true">
                        <TriangleAlert aria-hidden className="size-4" /> À
                        réapprovisionner
                      </Link>
                    </Button>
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
