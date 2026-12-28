"use client";

import { orderStatusLabel, STATUS_ORDER } from "@/lib/order-status.config";
import type { Order } from "@/types";
import { Check, Circle, X } from "lucide-react";

const shopTime = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Africa/Tunis",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export function OrderStatusTimeline({ order }: { readonly order: Order }) {
  const history = new Map(
    order.statusHistory?.map((event) => [event.status, event]),
  );
  const currentIndex = STATUS_ORDER.indexOf(order.status);
  const steps =
    order.status === "CANCELLED"
      ? [...STATUS_ORDER.filter((status) => history.has(status)), order.status]
      : STATUS_ORDER.filter((status) => {
          if (status === "DRAFT" || status === "AWAITING_PAYMENT") {
            return history.has(status) || status === order.status;
          }
          // Une commande payée d'avance n'est jamais passée par « En attente »
          return status !== "PENDING" || !history.has("AWAITING_PAYMENT");
        });

  return (
    <ol
      aria-label="Étapes de la commande"
      className="grid gap-2 lg:auto-cols-fr lg:grid-flow-col lg:gap-0"
    >
      {steps.map((status, index) => {
        const current = status === order.status;
        const event = history.get(status);
        const completed =
          !current &&
          (order.status === "CANCELLED" ||
            STATUS_ORDER.indexOf(status) < currentIndex);
        const Icon =
          status === "CANCELLED" ? X : completed || current ? Check : Circle;
        return (
          <li
            key={status}
            aria-current={current ? "step" : undefined}
            className="relative grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2 lg:grid-cols-1 lg:justify-items-center lg:gap-1 lg:text-center"
          >
            {index < steps.length - 1 && (
              <span
                aria-hidden
                className={`absolute top-4 left-1/2 hidden h-px w-full lg:block ${completed ? "bg-primary" : "bg-border"}`}
              />
            )}
            <span
              className={`relative grid size-8 shrink-0 place-items-center rounded-full border-2 ${status === "CANCELLED" ? "border-destructive bg-destructive text-white" : completed ? "border-primary bg-primary text-primary-foreground" : current ? "border-primary bg-[var(--secondary-container)] text-primary" : "border-border bg-card text-muted-foreground"}`}
            >
              <Icon aria-hidden className="size-4" />
            </span>
            <div className="min-w-0 pt-1 lg:pt-0">
              <p className={`text-sm ${current ? "font-bold" : "font-medium"}`}>
                {orderStatusLabel(status, order.deliveryType)}
              </p>
              {event ? (
                <time
                  dateTime={event.changedAt}
                  className="text-xs text-muted-foreground"
                >
                  {shopTime.format(new Date(event.changedAt))}
                </time>
              ) : (
                !completed &&
                !current && (
                  <p className="text-xs text-muted-foreground">À venir</p>
                )
              )}
              {event?.note && (
                <p className="break-words whitespace-pre-wrap text-xs text-muted-foreground">
                  {event.note}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
