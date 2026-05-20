"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useMarkAsRead } from "@/queries/notifications";
import type {
  Notification,
  NewOrderPayload,
  OrderCancelledPayload,
  LowStockPayload,
  DraftOrderConfirmedPayload,
} from "@/types/notification";
import { NotificationType } from "@/types/notification";
import { useNotificationsStore } from "@/stores/notif-store";
import {
  Flower,
  Forward,
  PackageMinus,
  X,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { formatPrice } from "@/lib/format";
import { Button } from "@/components/ui/button";

// ─── Meta par type ────────────────────────────────────────────────────────────

const NOTIFICATION_META: Record<
  NotificationType,
  { label: string; Icon: LucideIcon; color: string }
> = {
  NEW_ORDER: {
    label: "Nouvelle Commande",
    Icon: Flower,
    color: "text-primary",
  },
  LOW_STOCK: {
    label: "Stock Faible",
    Icon: PackageMinus,
    color: "text-warning",
  },
  ORDER_CANCELLED: {
    label: "Commande Annulée",
    Icon: XCircle,
    color: "text-error",
  },
  DRAFT_ORDER_CONFIRMED: {
    label: "Pré-commande confirmée",
    Icon: Flower,
    color: "text-primary",
  },
};

// ─── Type guards ──────────────────────────────────────────────────────────────

function isNewOrder(
  n: Notification,
): n is Notification & { payload: NewOrderPayload } {
  return n.type === "NEW_ORDER";
}

function isOrderCancelled(
  n: Notification,
): n is Notification & { payload: OrderCancelledPayload } {
  return n.type === "ORDER_CANCELLED";
}

function isLowStock(
  n: Notification,
): n is Notification & { payload: LowStockPayload } {
  return n.type === "LOW_STOCK";
}

export function isOrderDraftConfirmed(
  n: Notification,
): n is Notification & { payload: DraftOrderConfirmedPayload } {
  return n.type === "DRAFT_ORDER_CONFIRMED";
}

// ─── Toast Item ───────────────────────────────────────────────────────────────

interface ToastItemProps {
  notification: Notification;
}

function ToastItem({ notification }: ToastItemProps) {
  const removeToast = useNotificationsStore((s) => s.removeToast);
  const markAsReadStore = useNotificationsStore((s) => s.markAsRead);
  const { mutate: markAsReadApi } = useMarkAsRead();

  useEffect(() => {
    const timer = setTimeout(() => removeToast(notification.id), 5000);
    return () => clearTimeout(timer);
  }, [notification.id, removeToast]);

  function handleDismiss() {
    removeToast(notification.id);
    markAsReadStore(notification.id);
    markAsReadApi(notification.id);
  }

  let body: React.ReactNode;
  let actionHref: string;
  let actionLabel: string;

  if (isNewOrder(notification)) {
    const p = notification.payload;
    body = (
      <>
        <p className="text-sm font-medium text-on-surface">{p.customerName}</p>
        <p className="text-xs text-on-surface-variant mt-0.5">
          {formatPrice(p.totalAmount)} · {p.itemCount} article
          {p.itemCount > 1 ? "s" : ""}
          {p.deliveryZone ? ` · ${p.deliveryZone}` : ""}
        </p>
      </>
    );
    actionHref = `/orders/${p.orderId}`;
    actionLabel = "Voir la commande";
  } else if (isOrderCancelled(notification)) {
    const p = notification.payload;
    body = (
      <>
        <p className="text-sm font-medium text-on-surface">{p.customerName}</p>
        <p className="text-xs text-on-surface-variant mt-0.5">
          Commande #{p.orderNumber} · {formatPrice(p.totalAmount)}
        </p>
      </>
    );
    actionHref = `/orders/${p.orderId}`;
    actionLabel = "Voir la commande";
  } else if (isLowStock(notification)) {
    const p = notification.payload;
    body = (
      <>
        <p className="text-sm font-medium text-on-surface">{p.productName}</p>
        <p className="text-xs text-on-surface-variant mt-0.5">
          Stock: {p.currentStock} unité{p.currentStock !== 1 ? "s" : ""} ·
          Seuil: {p.threshold}
        </p>
      </>
    );
    actionHref = `/products/${p.productId}`;
    actionLabel = "Voir le produit";
  } else if (isOrderDraftConfirmed(notification)) {
    const p = notification.payload;
    body = (
      <>
        <p className="text-sm font-medium text-on-surface">{p.customerName}</p>
        <p className="text-xs text-on-surface-variant mt-0.5">
          Commande #{p.orderNumber} · {formatPrice(p.totalAmount)}
        </p>
      </>
    );
    actionHref = `/orders/${p.orderId}`;
    actionLabel = "Voir la commande";
  } else {
    return null;
  }

  const { label, Icon, color } = NOTIFICATION_META[notification.type];

  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-sm w-full overflow-hidden">
      <div className="h-0.5 bg-primary-container animate-[shrink_5s_linear_forwards]" />

      <div className="p-4">
        <div className="flex items-start justify-between gap-3 mb-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0">
              <Icon className={`w-5 h-5 ${color}`} />
            </div>
            <p className={`text-sm font-semibold ${color}`}>{label}</p>
          </div>
          <Button
            onClick={handleDismiss}
            className="text-outline hover:text-on-surface transition-colors flex-shrink-0"
            variant="outline"
          >
            <X />
          </Button>
        </div>

        {body}

        <Link
          href={actionHref}
          onClick={handleDismiss}
          className="inline-flex items-center gap-1 mt-3 text-xs font-semibold text-primary hover:underline underline-offset-4"
        >
          {actionLabel}
          <Forward className="w-5 h-5" />
        </Link>
      </div>
    </div>
  );
}

// ─── Container ────────────────────────────────────────────────────────────────

export function NotificationToastContainer() {
  const toasts = useNotificationsStore((s) => s.toasts);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-2 right-2 sm:top-4 sm:right-4 z-50 flex flex-col gap-3 max-w-[calc(100vw-1rem)] w-80">
      {toasts.map((notif) => (
        <ToastItem key={notif.id} notification={notif} />
      ))}
    </div>
  );
}
