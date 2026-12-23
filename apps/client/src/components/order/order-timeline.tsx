"use client";

import { OrderStatus } from "@/lib/api/types";
import { Check } from "lucide-react";

const STEPS: { status: OrderStatus; label: string }[] = [
  { status: OrderStatus.PENDING,   label: "En attente" },
  { status: OrderStatus.CONFIRMED, label: "Confirmée" },
  { status: OrderStatus.PREPARING, label: "En préparation" },
  { status: OrderStatus.READY,     label: "En livraison" },
  { status: OrderStatus.DELIVERED, label: "Livrée" },
];

const BADGE_FALLBACK: Partial<Record<OrderStatus, { label: string; className: string }>> = {
  [OrderStatus.DRAFT]:     { label: "Brouillon", className: "bg-gray-100 text-gray-700" },
  [OrderStatus.AWAITING_PAYMENT]: { label: "Paiement attendu", className: "bg-amber-100 text-amber-900" },
  [OrderStatus.CANCELLED]: { label: "Annulée",   className: "bg-red-100 text-red-800" },
};

export function OrderTimeline({ status }: { status: OrderStatus }) {
  const fallback = BADGE_FALLBACK[status];

  if (fallback) {
    return (
      <span className={`inline-block px-3 py-1 text-sm font-medium rounded-full ${fallback.className}`}>
        {fallback.label}
      </span>
    );
  }

  const currentIndex = STEPS.findIndex((s) => s.status === status);

  return (
    <ol className="space-y-2">
      {STEPS.map((step, index) => {
        const done   = index < currentIndex;
        const active = index === currentIndex;

        return (
          <li key={step.status} className="flex items-center gap-2.5">
            <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 ${
              done   ? "bg-brand" :
              active ? "bg-brand ring-2 ring-brand/30" :
                       "bg-gray-200"
            }`}>
              {done   && <Check className="w-3 h-3 text-white" strokeWidth={3} />}
              {active && <div className="w-2 h-2 rounded-full bg-white" />}
            </div>
            <span className={`text-sm ${
              active ? "font-semibold text-brand" :
              done   ? "text-gray-500" :
                       "text-gray-300"
            }`}>
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
