import { DeliveryType, OrderStatus } from "@/lib/api/types";
import { Check } from "lucide-react";

/** Le parcours de la commande ; l'étape « Paiement » n'existe que pour un paiement d'avance. */
export function OrderTimeline({ status, prepaid, deliveryType, paymentNote }: {
  readonly status: OrderStatus;
  readonly prepaid: boolean;
  readonly deliveryType: DeliveryType;
  /** « Attendu » ou « En partie reçu », à côté de l’étape en cours. */
  readonly paymentNote?: string;
}) {
  if (status === OrderStatus.CANCELLED || status === OrderStatus.DRAFT) return null;

  const labels = [
    "Commande enregistrée",
    ...(prepaid ? ["Paiement"] : []),
    status === OrderStatus.PENDING || status === OrderStatus.AWAITING_PAYMENT ? "Confirmation de la boutique" : "Confirmée",
    "En préparation",
    "Prête",
    deliveryType === DeliveryType.LIVRAISON ? "Livrée" : "Retirée",
  ];
  // Le rang de l'étape en cours, compté sans l'étape de paiement
  const rank = { PENDING: 1, AWAITING_PAYMENT: 0, CONFIRMED: 1, PREPARING: 2, READY: 3, DELIVERED: 5 }[status];
  const current = status === OrderStatus.AWAITING_PAYMENT ? 1 : rank + (prepaid ? 1 : 0);

  return (
    <ol className="space-y-2" aria-label="Avancement de la commande">
      {labels.map((label, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li key={label} aria-current={active ? "step" : undefined} className="flex items-center gap-2.5">
            <span
              aria-hidden
              className={`flex size-5 shrink-0 items-center justify-center rounded-full ${done ? "bg-brand" : active ? "bg-brand ring-2 ring-brand/30" : "bg-gray-200"}`}
            >
              {done && <Check className="size-3 text-white" strokeWidth={3} />}
              {active && <span className="size-2 rounded-full bg-white" />}
            </span>
            <span className={`text-sm ${active ? "font-semibold text-brand-dark" : done ? "" : "text-subtle"}`}>
              {label}
              {active && label === "Paiement" && paymentNote && <span className="font-normal text-subtle"> · {paymentNote}</span>}
              {done && <span className="sr-only"> (terminé)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
