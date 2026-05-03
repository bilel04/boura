"use client";

import { KpiCard } from "@/components/shared/KpiCard/KpiCard";
import { OrderStatusBadge } from "@/components/shared/Order/StatusBadge";
import { formatDate, formatPrice } from "@/lib/format";
import { useDashboardStats } from "@/queries/orders";
import {
  CalendarCheck2,
  ChartColumnBig,
  Euro,
  ListChecks,
  Receipt,
  Truck,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import dynamic from "next/dynamic";

const DailyPaymentsModal = dynamic(
  () => import("@/components/shared/Order/DailyPaymentsModal").then((mod) => mod.DailyPaymentsModal),
  {
    ssr: false,
  },
);

export default function DashboardPage() {
  const { data: stats, isLoading } = useDashboardStats();
  const [revenueModalOpen, setRevenueModalOpen] = useState(false);
  return (
    <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 lg:space-y-8">
      <DailyPaymentsModal open={revenueModalOpen} onOpenChange={setRevenueModalOpen} />
      {/* KPI Cards */}
      <section>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {isLoading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 animate-pulse h-32"
              />
            ))
          ) : (
            <>
              {[
                <KpiCard
                  key="orders"
                  title="Commandes passées aujourd'hui"
                  value={stats?.today.count ?? 0}
                  delta={stats?.today.delta}
                  icon={ListChecks}
                />,
                <KpiCard
                  key="revenue"
                  title="Revenus du jour"
                  value={formatPrice(stats?.today.revenue ?? 0)}
                  delta={stats?.today.delta}
                  icon={Euro}
                  onClick={() => setRevenueModalOpen(true)}
                />,
                <KpiCard
                  key="pending"
                  title="En attente"
                  value={stats?.today.count ?? 0}
                  icon={CalendarCheck2}
                  variant={(stats?.today.count ?? 0) > 5 ? "warning" : "default"}
                />,
                <KpiCard
                  key="deliver"
                  title="À livrer aujourd'hui"
                  value={stats?.toDeliverToday ?? 0}
                  icon={Truck}
                  variant={(stats?.toDeliverToday ?? 0) > 0 ? "warning" : "default"}
                />,
                <KpiCard
                  key="stock"
                  title="Stock faible"
                  value={stats?.lowStockCount ?? 0}
                  icon={CalendarCheck2}
                  variant={(stats?.lowStockCount ?? 0) > 0 ? "error" : "default"}
                />,
              ].map((card, i) => (
                <div
                  key={card.key}
                  className="animate-kpi-pop"
                  style={{ animationDelay: `${i * 80}ms` }}
                >
                  {card}
                </div>
              ))}
            </>
          )}
        </div>
      </section>

      {/* Weekly Sales Chart */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6">
        <h2 className="text-base font-semibold text-on-surface mb-5 flex items-center gap-2">
          <ChartColumnBig className="w-5 h-5" />
          Ventes de la semaine
        </h2>

        {isLoading ? (
          <div className="h-40 animate-pulse bg-surface-container rounded-lg" />
        ) : (
          <div className="flex items-end gap-3 h-40 mt-5">
            {(stats?.weeklySales ?? []).map((day, idx) => {
              const maxRevenue = Math.max(
                ...(stats?.weeklySales ?? []).map((d) => d.revenue),
                1,
              );
              const heightPct = Math.round((day.revenue / maxRevenue) * 100);

              return (
                <div
                  key={day.day}
                  className="flex-1 flex flex-col items-center gap-1.5"
                >
                  <span className="text-xs text-on-surface-variant">
                    {day.revenue > 0 ? formatPrice(day.revenue) : ""}
                  </span>
                  <div className="w-full flex items-end" style={{ height: 96 }}>
                    <div
                      className="w-full bg-primary-container rounded-t-md transition-all self-end origin-bottom animate-bar-grow"
                      style={{
                        height: `${Math.max(heightPct, 4)}%`,
                        animationDelay: `${idx * 60}ms`,
                      }}
                    />
                  </div>
                  <span className="text-xs font-medium text-on-surface-variant">
                    {day.day}{" "}
                    <span className="hidden min-[900px]:inline">
                      {day.date === new Date().toISOString().split("T")[0]
                        ? "(aujourd'hui)"
                        : ""}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent Orders */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-outline-variant flex items-center justify-between">
          <h2 className="text-base font-semibold text-on-surface flex items-center gap-2">
            <Receipt className="w-5 h-5" />
            Commandes récentes
          </h2>
          <Link
            href="/orders"
            className="text-sm text-primary font-medium hover:underline underline-offset-4"
          >
            Voir tout
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-outline-variant bg-surface-container-low">
                <th className="text-left px-6 py-3 text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                  Référence
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                  Client
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                  Date
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                  Montant
                </th>
                <th className="text-left px-6 py-3 text-xs font-medium text-on-surface-variant uppercase tracking-wider">
                  Statut
                </th>
                <th className="px-6 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {isLoading
                ? Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      {Array.from({ length: 6 }).map((_, j) => (
                        <td key={j} className="px-6 py-4">
                          <div className="h-4 bg-surface-container animate-pulse rounded" />
                        </td>
                      ))}
                    </tr>
                  ))
                : (stats?.recentOrders ?? []).map((order, i) => (
                    <tr
                      key={order.createdAt + order.id}
                      className="hover:bg-surface-container-low transition-colors animate-row-in"
                      style={{ animationDelay: `${i * 50}ms` }}
                    >
                      <td className="px-6 py-4 font-mono text-xs text-on-surface font-medium">
                        #{order.orderNumber}
                      </td>
                      <td className="px-6 py-4">
                        <div>
                          <p className="font-medium text-on-surface">
                            {order.customerName}
                          </p>
                          <p className="text-xs text-on-surface-variant">
                            {order.customerPhone}
                          </p>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-on-surface-variant text-xs">
                        {formatDate(order.createdAt)}
                      </td>
                      <td className="px-6 py-4 font-semibold text-on-surface">
                        {formatPrice(order.totalAmount)}
                      </td>
                      <td className="px-6 py-4">
                        <OrderStatusBadge status={order.status} />
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Link
                          href={`/orders/${order.id}`}
                          className="text-primary hover:underline text-xs font-medium"
                        >
                          Voir
                        </Link>
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>

          {!isLoading && (stats?.recentOrders ?? []).length === 0 && (
            <div className="py-12 text-center text-on-surface-variant">
              <Receipt className="mx-auto mb-3 w-8 h-8" />
              Aucune commande récente
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
