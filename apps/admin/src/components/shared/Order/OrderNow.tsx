import { SHOP_LABELS } from "@/components/shared/ShopSelect";
import { formatPrice } from "@/lib/format";
import type { Order } from "@/types";
import { returnableCents } from "./OrderRefunds";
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

/** L'argent de la commande en une ligne : ce qu'il reste à recevoir, ou à rendre. */
export function moneyNow(order: Order): { label: string; amount: number; detail: string } {
  const paid = order.paidAmount;
  if (order.status === "DRAFT") return { label: "Montant provisoire", amount: order.finalAmount, detail: "" };
  if (order.status === "CANCELLED") {
    if (order.refundPending) {
      const refunded = order.refundedAmount ?? 0;
      return {
        label: "À rembourser",
        amount: returnableCents(order) / 100,
        detail: `Encaissé ${formatPrice(paid)}${refunded > 0 ? ` · déjà rendu ${formatPrice(refunded)}` : ""}`,
      };
    }
    return { label: "Rendu", amount: order.refundedAmount ?? 0, detail: paid > 0 ? `Encaissé ${formatPrice(paid)}` : "Rien n’a été encaissé" };
  }
  const remaining = Math.max(0, Math.round((order.finalAmount - paid) * 100)) / 100;
  const choice = order.paymentChoice ? ` · ${CHOICES[order.paymentChoice]}` : "";
  return {
    label: "Reste à payer",
    amount: remaining,
    detail: `Encaissé ${formatPrice(paid)} sur ${formatPrice(order.finalAmount)}${choice}`,
  };
}

/** En haut de la fiche : statut, créneau, somme. */
export function OrderNow({ order }: { readonly order: Order }) {
  const money = moneyNow(order);
  const date = order.deliveryDate?.slice(0, 10);
  const time = order.slotStart && order.slotEnd ? `${order.slotStart} – ${order.slotEnd}` : order.deliveryTime;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <OrderStatusBadge status={order.status} />
        {date && !["DELIVERED", "CANCELLED"].includes(order.status) && <span className="text-sm font-medium">{fromToday(date)}</span>}
      </div>
      {date && (
        <p className="font-heading text-xl text-primary first-letter:uppercase">
          {day.format(new Date(date))}{time && ` · ${time}`}
        </p>
      )}
      <p className="text-sm text-muted-foreground">
        {order.deliveryType === "MAGASIN" ? "Retrait" : "Livraison"} · {order.deliveryZone || SHOP_LABELS[order.shop]}
      </p>
      <div>
        <p className="text-xs font-medium uppercase">{money.label}</p>
        <p className="font-heading text-3xl font-semibold text-primary tabular-nums">{formatPrice(money.amount)}</p>
        {money.detail && <p className="text-sm text-muted-foreground">{money.detail}</p>}
      </div>
    </div>
  );
}
