import { SHOP_LABELS } from "@/components/shared/ShopSelect";
import { formatHours, formatPrice } from "@/lib/format";
import type { Order } from "@/types";
import { owedCents } from "./OrderRefunds";
import { OrderStatusBadge } from "./StatusBadge";

const CHOICES = {
  CASH: "espèces à la remise",
  SHOP: "paiement en boutique",
  BANK_TRANSFER: "virement bancaire",
  MONEY_TRANSFER: "mandat",
};

const shopDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis" });

function fromToday(date: string) {
  const days = Math.round((Date.parse(date.slice(0, 10)) - Date.parse(shopDay.format(new Date()))) / 86_400_000);
  if (days === 0) return "aujourd’hui";
  if (days === 1) return "demain";
  return days > 0 ? `dans ${days} j` : `il y a ${-days} j`;
}

const day = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });

/** L'argent de la commande : ce qu'il reste à recevoir, ou à rendre. */
export function moneyNow(order: Order): { label: string; amount: number; detail: string; due: boolean } {
  const paid = order.paidAmount;
  const owed = order.refundPending ? owedCents(order) : 0;
  if (owed > 0) {
    const price = order.status === "CANCELLED" ? "" : ` sur ${formatPrice(order.finalAmount)}`;
    const refunded = order.refundedAmount ?? 0;
    return {
      label: "À rembourser",
      amount: owed / 100,
      detail: `Encaissé ${formatPrice(paid)}${price}${refunded > 0 ? ` · déjà rendu ${formatPrice(refunded)}` : ""}`,
      due: true,
    };
  }
  if (order.status === "DRAFT") {
    // Sans article, le total n'est que la livraison : le prix reste à fixer
    if (!order.items?.length) {
      const fee = order.finalAmount > 0 ? ` · livraison ${formatPrice(order.finalAmount)}` : "";
      return { label: "Acompte encaissé", amount: paid, detail: `Prix à fixer à la confirmation${fee}`, due: false };
    }
    const left = Math.max(0, Math.round((order.finalAmount - paid) * 100)) / 100;
    const detail = paid > 0 ? `Encaissé ${formatPrice(paid)} · reste ${formatPrice(left)}` : "";
    return { label: "Montant provisoire", amount: order.finalAmount, detail, due: false };
  }
  if (order.status === "CANCELLED") {
    const detail = paid > 0 ? `Encaissé ${formatPrice(paid)}` : "Rien n’a été encaissé";
    return { label: "Rendu", amount: order.refundedAmount ?? 0, detail, due: false };
  }
  const remaining = Math.max(0, Math.round((order.finalAmount - paid) * 100)) / 100;
  const choice = order.paymentChoice ? ` · ${CHOICES[order.paymentChoice]}` : "";
  return {
    label: "Reste à payer",
    amount: remaining,
    detail: `Encaissé ${formatPrice(paid)} sur ${formatPrice(order.finalAmount)}${choice}`,
    due: remaining > 0,
  };
}

/** En haut de la fiche : statut et mode, puis créneau. */
export function OrderNow({ order }: { readonly order: Order }) {
  const date = order.deliveryDate?.slice(0, 10);
  // La zone d’un retrait vaut « MAGASIN » : c’est la boutique qu’il faut nommer
  const pickup = order.deliveryType === "MAGASIN";
  const time = order.slotStart && order.slotEnd ? formatHours(order.slotStart, order.slotEnd) : order.deliveryTime;

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <OrderStatusBadge status={order.status} deliveryType={order.deliveryType} />
          <span className="text-muted-foreground">
            {pickup ? "Retrait" : "Livraison"} · {(!pickup && order.deliveryZone) || SHOP_LABELS[order.shop]}
          </span>
        </div>
        {date && !["DELIVERED", "CANCELLED"].includes(order.status) && (
          <span className="text-sm font-semibold text-muted-foreground">{fromToday(date)}</span>
        )}
      </div>
      {date && (
        <p className="text-xl font-bold first-letter:uppercase">
          {day.format(new Date(date))}{time && ` · ${time}`}
        </p>
      )}
    </div>
  );
}
