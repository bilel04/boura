"use client";

import { CheckCircle2, Circle, XCircle } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { ORDER_STATUS_CONFIG, STATUS_ORDER } from "@/lib/order-status.config";
import { cn } from "@/lib/utils";
import { Order, OrderStatus } from "@/types";

interface OrderStatusTimelineProps {
  order: Order;
}

export function OrderStatusTimeline({ order }: OrderStatusTimelineProps) {
  const isCancelled = order.status === "CANCELLED";

  // Build a map of status -> history entry
  const historyMap = new Map(order.statusHistory?.map((h) => [h.status, h]));

  const getStepState = (
    status: OrderStatus,
  ): "completed" | "current" | "upcoming" => {
    if (isCancelled) {
      const statusIdx = STATUS_ORDER.indexOf(status);
      const currentIdx = STATUS_ORDER.indexOf(order.status as OrderStatus);
      if (statusIdx < currentIdx) return "completed";
      if (statusIdx === currentIdx) return "current";
      return "upcoming";
    }
    const currentIdx = STATUS_ORDER.indexOf(order.status);
    const statusIdx = STATUS_ORDER.indexOf(status);
    if (statusIdx < currentIdx) return "completed";
    if (statusIdx === currentIdx) return "current";
    return "upcoming";
  };

  return (
    <div className="space-y-1">
      {/* Normal flow */}
      {STATUS_ORDER.map((status, idx) => {
        const config = ORDER_STATUS_CONFIG[status];
        const historyEntry = historyMap.get(status);
        const state = getStepState(status);
        const isLast = idx === STATUS_ORDER.length - 1;

        return (
          <div key={status} className="flex gap-4">
            {/* Icon + connector */}
            <div className="flex flex-col items-center">
              <div
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-all",
                  state === "completed" && "bg-green-100 text-green-600",
                  state === "current" &&
                    `${config.bgColor} ${config.textColor}`,
                  state === "upcoming" && "bg-muted text-muted-foreground",
                )}
              >
                {state === "completed" ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <Circle
                    className={cn(
                      "h-4 w-4",
                      state === "current" && "fill-current opacity-30",
                    )}
                  />
                )}
              </div>
              {!isLast && (
                <div
                  className={cn(
                    "my-1 w-0.5 flex-1",
                    state === "completed" ? "bg-green-200" : "bg-border",
                  )}
                  style={{ minHeight: 16 }}
                />
              )}
            </div>

            {/* Content */}
            <div className="pb-4 pt-1 min-w-0">
              <p
                className={cn(
                  "text-sm font-medium leading-none",
                  state === "upcoming" && "text-muted-foreground",
                )}
              >
                {config.label}
              </p>
              {historyEntry && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {format(
                    new Date(historyEntry.changedAt),
                    "d MMM yyyy à HH:mm",
                    {
                      locale: fr,
                    },
                  )}
                </p>
              )}
              {historyEntry?.note && (
                <p className="mt-1 text-xs italic text-muted-foreground">
                  {historyEntry.note}
                </p>
              )}
            </div>
          </div>
        );
      })}

      {/* Cancelled step */}
      {isCancelled && (
        <div className="flex gap-4">
          <div className="flex flex-col items-center">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
              <XCircle className="h-4 w-4" />
            </div>
          </div>
          <div className="pt-1">
            <p className="text-sm font-medium text-red-700">
              {ORDER_STATUS_CONFIG.CANCELLED.label}
            </p>
            {historyMap.get("CANCELLED") && (
              <p className="mt-1 text-xs text-muted-foreground">
                {format(
                  new Date(historyMap.get("CANCELLED")!.changedAt),
                  "d MMM yyyy à HH:mm",
                  { locale: fr },
                )}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
