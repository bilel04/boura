"use client";

import { formatPrice } from "@/lib/format";
import { useMarkAsRead } from "@/queries/notifications";
import { useNotificationsStore } from "@/stores/notif-store";
import type { Notification } from "@/types/notification";
import { AlertTriangle, CheckCircle, Package, XCircle } from "lucide-react";
import {
  formatRelativeTime,
  isLowStock,
  isNewOrder,
  isOrderCancelled,
  isOrderDraftConfirmed,
} from "./notification-helpers";

interface NotificationItemProps {
  notification: Notification;
  onOpen: (notification: Notification) => void;
}

export function NotificationItem({
  notification,
  onOpen,
}: NotificationItemProps) {
  const markAsReadStore = useNotificationsStore((s) => s.markAsRead);
  const { mutate: markAsReadApi } = useMarkAsRead();

  const isRead = notification.readBy.includes("me");

  function handleClick() {
    if (!isRead) {
      markAsReadStore(notification.id);
      markAsReadApi(notification.id);
    }
    onOpen(notification);
  }

  let icon: React.ReactNode;
  let title: string;
  let subtitle: string;

  if (isNewOrder(notification)) {
    const p = notification.payload;
    icon = <Package className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />;
    title = p.customerName;
    subtitle = `${formatPrice(p.totalAmount)} · ${p.itemCount} article${p.itemCount > 1 ? "s" : ""}${p.deliveryZone ? ` · ${p.deliveryZone}` : ""}`;
  } else if (isOrderCancelled(notification)) {
    const p = notification.payload;
    icon = <XCircle className="w-4 h-4 text-error flex-shrink-0 mt-0.5" />;
    title = p.customerName;
    subtitle = `Commande #${p.orderNumber} annulée · ${formatPrice(p.totalAmount)}`;
  } else if (isLowStock(notification)) {
    const p = notification.payload;
    icon = (
      <AlertTriangle className="w-4 h-4 text-warning flex-shrink-0 mt-0.5" />
    );
    title = p.productName;
    subtitle = `Stock: ${p.currentStock} unité${p.currentStock !== 1 ? "s" : ""} (seuil: ${p.threshold})`;
  } else if (isOrderDraftConfirmed(notification)) {
    const p = notification.payload;
    icon = <CheckCircle className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />;
    title = p.customerName;
    subtitle = `Pré-commande #${p.orderNumber} confirmée · ${formatPrice(p.totalAmount)}`;
  } else {
    return null;
  }

  return (
    <button
      onClick={handleClick}
      className={`w-full text-left px-4 py-3 border-b border-outline-variant transition-colors cursor-pointer ${
        isRead
          ? "opacity-50 hover:bg-surface-container-low/50"
          : "hover:bg-surface-container-low"
      }`}
    >
      <div className="flex items-start gap-3">
        <div className="mt-1.5 flex-shrink-0">
          {!isRead ? (
            <div className="w-2 h-2 rounded-full bg-primary" />
          ) : (
            <div className="w-2 h-2" />
          )}
        </div>

        <div className="flex items-start gap-2 flex-1 min-w-0">
          {icon}
          <div className="min-w-0">
            <p className="text-sm font-medium text-on-surface">{title}</p>
            <p className="text-xs text-on-surface-variant mt-0.5 truncate">
              {subtitle}
            </p>
            <p className="text-xs text-outline mt-1">
              {formatRelativeTime(notification.createdAt)}
            </p>
          </div>
        </div>
      </div>
    </button>
  );
}
