import { formatPrice } from "@/lib/format";
import type {
  DeliveryAlertPayload,
  DraftOrderConfirmedPayload,
  EmailFailedPayload,
  LowStockPayload,
  NewOrderPayload,
  Notification,
  OrderCancelledPayload,
} from "@/types/notification";
import { AlertTriangle, CheckCircle, MailWarning, Package, Truck, Wallet, XCircle } from "lucide-react";

const labels = {
  NEW_ORDER: {
    title: "Nouvelle commande",
    Icon: Package,
    color: "text-primary",
  },
  ORDER_CANCELLED: {
    title: "Commande annulée",
    Icon: XCircle,
    color: "text-destructive",
  },
  DRAFT_ORDER_CONFIRMED: {
    title: "Pré-commande confirmée",
    Icon: CheckCircle,
    color: "text-primary",
  },
  PAYMENT_DECLARED: {
    title: "Mandat annoncé",
    Icon: Wallet,
    color: "text-primary",
  },
  PAYMENT_OVERDUE: {
    title: "Paiement en retard",
    Icon: AlertTriangle,
    color: "text-destructive",
  },
  DELIVERY_FAILED: {
    title: "Livraison manquée",
    Icon: Truck,
    color: "text-destructive",
  },
  DELIVERY_REFUSED: {
    title: "Remise refusée",
    Icon: AlertTriangle,
    color: "text-destructive",
  },
  LOW_STOCK: {
    title: "Stock faible",
    Icon: AlertTriangle,
    color: "text-tertiary",
  },
  EMAIL_FAILED: {
    title: "E-mail non envoyé",
    Icon: MailWarning,
    color: "text-destructive",
  },
};

const time = new Intl.DateTimeFormat("fr-TN", {
  timeZone: "Africa/Tunis",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  hourCycle: "h23",
  minute: "2-digit",
});

export function notificationTime(createdAt: string) {
  return time.format(new Date(createdAt));
}

export function describeNotification(
  notification: Pick<Notification, "type" | "payload">,
) {
  const { type, payload } = notification;
  if (type === "LOW_STOCK") {
    const stock = payload as LowStockPayload;
    return {
      ...labels.LOW_STOCK,
      summary: `${stock.productName} · ${stock.currentStock} en stock`,
      fields: [
        ["Produit", stock.productName],
        ["Stock actuel", String(stock.currentStock)],
        ["Seuil d’alerte", String(stock.threshold)],
      ],
      href: `/inventory?search=${encodeURIComponent(stock.productName)}`,
      action: "Voir le produit",
    };
  }

  if (type === "EMAIL_FAILED") {
    const failure = payload as EmailFailedPayload;
    return {
      ...labels.EMAIL_FAILED,
      summary: failure.reference,
      fields: [["Envoi", failure.reference]],
      href: "/settings",
      action: "Voir dans Réglages",
    };
  }

  if (type === "DELIVERY_FAILED" || type === "DELIVERY_REFUSED") {
    const delivery = payload as DeliveryAlertPayload;
    return {
      ...labels[type],
      summary: `${delivery.orderNumber} · ${delivery.courierName}`,
      fields: [
        ["Commande", delivery.orderNumber],
        ["Livreur", delivery.courierName],
        ["Détail", delivery.detail],
      ],
      href: `/orders/${encodeURIComponent(delivery.orderId)}`,
      action: "Voir la commande",
    };
  }

  const order = payload as
    | NewOrderPayload
    | OrderCancelledPayload
    | DraftOrderConfirmedPayload;
  const amount = formatPrice(order.totalAmount);
  const fields = [
    ["Commande", order.orderNumber],
    ["Client", order.customerName],
    ["Montant", amount],
  ];
  if ("itemCount" in order) {
    fields.push(["Articles", String(order.itemCount)]);
    if (order.deliveryZone)
      fields.push(["Zone de livraison", order.deliveryZone]);
  }

  return {
    ...labels[type],
    summary: `${order.orderNumber} · ${order.customerName} · ${amount}`,
    fields,
    href: `/orders/${encodeURIComponent(order.orderId)}`,
    action: "Voir la commande",
  };
}
