import { DeliveryType, PaymentStatus, type Order } from "@/lib/api/types";
import { formatPrice } from "@/lib/format";
import { CircleCheck, Clock } from "lucide-react";
import type { ReactNode } from "react";

const Row = ({ label, value }: { readonly label: string; readonly value: number }) => (
  <div className="flex flex-wrap justify-between gap-x-4">
    <dt className="text-muted-foreground">{label}</dt>
    <dd className="ml-auto font-semibold whitespace-nowrap">{formatPrice(value)}</dd>
  </div>
);

/**
 * Ce qui est payé et ce qui reste. L’API connaît l’acompte reçu, jamais un
 * acompte demandé : rien n’en est annoncé avant qu’il soit saisi.
 */
export function PaymentCard({ order, prepaid, children }: {
  readonly order: Order;
  readonly prepaid: boolean;
  readonly children?: ReactNode;
}) {
  const paid = order.paymentStatus === PaymentStatus.PAID;
  const later = order.deliveryType === DeliveryType.MAGASIN ? "au retrait" : "à la livraison";
  const refunded = order.paymentStatus === PaymentStatus.REFUNDED;
  const remaining = paid || refunded ? 0 : Math.max(0, Math.round((order.finalAmount - order.paidAmount) * 1000) / 1000);
  const badge = refunded ? "Remboursé"
    : paid ? "Payé"
    : order.depositAmount > 0 ? "Acompte reçu"
      : order.paidAmount > 0 ? "Payé en partie"
        : prepaid ? "Paiement attendu" : later.replace(/^./, (first) => first.toUpperCase());
  const Icon = paid || refunded || order.paidAmount > 0 ? CircleCheck : Clock;

  return (
    <section className="space-y-4 rounded-lg border border-subtle bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-xl font-semibold text-brand-dark">Votre paiement</h2>
        <p className="inline-flex items-center gap-1.5 rounded-full bg-soft px-3 py-1 text-sm font-semibold">
          <Icon aria-hidden className="size-4" />{badge}
        </p>
      </div>
      <dl className="space-y-2">
        <Row label="Total" value={order.finalAmount} />
        <Row label="Déjà reçu" value={order.paidAmount} />
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-t border-current pt-3">
          <dt className="font-bold">{!prepaid && remaining > 0 ? `À payer ${later}` : "Reste à payer"}</dt>
          <dd className="ml-auto text-2xl font-bold whitespace-nowrap text-brand-dark">{formatPrice(remaining)}</dd>
        </div>
      </dl>
      {children}
    </section>
  );
}
