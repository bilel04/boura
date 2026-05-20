"use client";

import { formatPrice } from "@/lib/format";
import type { Notification } from "@/types/notification";
import {
  AlertTriangle,
  CheckCircle,
  ExternalLink,
  Hash,
  MapPin,
  Package,
  User,
  X,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { DetailRow } from "./DetailRow";
import {
  formatRelativeTime,
  isLowStock,
  isNewOrder,
  isOrderCancelled,
  isOrderDraftConfirmed,
} from "./notification-helpers";

interface NotificationDetailModalProps {
  notification: Notification;
  onClose: () => void;
  onNavigate: () => void;
}

export function NotificationDetailModal({
  notification,
  onClose,
  onNavigate,
}: NotificationDetailModalProps) {
  let icon: React.ReactNode;
  let title: string;
  let body: React.ReactNode;
  let actionHref: string;
  let actionLabel: string;

  if (isNewOrder(notification)) {
    const p = notification.payload;
    icon = <Package className="w-5 h-5 text-primary" />;
    title = "Nouvelle commande";
    actionHref = `/orders/${p.orderId}`;
    actionLabel = "Voir la commande";
    body = (
      <>
        <DetailRow
          icon={<Hash className="w-4 h-4 text-outline" />}
          label="Numéro de commande"
          value={`#${p.orderNumber}`}
        />
        <DetailRow
          icon={<User className="w-4 h-4 text-outline" />}
          label="Client"
          value={p.customerName}
        />
        <DetailRow
          icon={<Package className="w-4 h-4 text-outline" />}
          label="Commande"
          value={
            <>
              {p.itemCount} article{p.itemCount > 1 ? "s" : ""} ·{" "}
              <span className="text-primary font-semibold">
                {formatPrice(p.totalAmount)}
              </span>
            </>
          }
        />
        {p.deliveryZone && (
          <DetailRow
            icon={<MapPin className="w-4 h-4 text-outline" />}
            label="Zone de livraison"
            value={p.deliveryZone}
          />
        )}
      </>
    );
  } else if (isOrderCancelled(notification)) {
    const p = notification.payload;
    icon = <XCircle className="w-5 h-5 text-error" />;
    title = "Commande annulée";
    actionHref = `/orders/${p.orderId}`;
    actionLabel = "Voir la commande";
    body = (
      <>
        <DetailRow
          icon={<Hash className="w-4 h-4 text-outline" />}
          label="Numéro de commande"
          value={`#${p.orderNumber}`}
        />
        <DetailRow
          icon={<User className="w-4 h-4 text-outline" />}
          label="Client"
          value={p.customerName}
        />
        <DetailRow
          icon={<Package className="w-4 h-4 text-outline" />}
          label="Montant"
          value={
            <span className="text-error font-semibold">
              {formatPrice(p.totalAmount)}
            </span>
          }
        />
      </>
    );
  } else if (isLowStock(notification)) {
    const p = notification.payload;
    icon = <AlertTriangle className="w-5 h-5 text-warning" />;
    title = "Stock faible";
    actionHref = `/products/${p.productId}`;
    actionLabel = "Voir le produit";
    body = (
      <>
        <DetailRow
          icon={<Package className="w-4 h-4 text-outline" />}
          label="Produit"
          value={p.productName}
        />
        <DetailRow
          icon={<AlertTriangle className="w-4 h-4 text-outline" />}
          label="Stock actuel"
          value={
            <span className="text-warning font-semibold">
              {p.currentStock} unité{p.currentStock !== 1 ? "s" : ""}
            </span>
          }
        />
        <DetailRow
          icon={<Hash className="w-4 h-4 text-outline" />}
          label="Seuil d'alerte"
          value={`${p.threshold} unités`}
        />
      </>
    );
  } else if (isOrderDraftConfirmed(notification)) {
    const p = notification.payload;
    icon = <CheckCircle className="w-5 h-5 text-primary" />;
    title = "Pré-commande confirmée";
    actionHref = `/orders/${p.orderId}`;
    actionLabel = "Voir la commande";
    body = (
      <>
        <DetailRow
          icon={<Hash className="w-4 h-4 text-outline" />}
          label="Numéro de commande"
          value={`#${p.orderNumber}`}
        />
        <DetailRow
          icon={<User className="w-4 h-4 text-outline" />}
          label="Client"
          value={p.customerName}
        />
        <DetailRow
          icon={<Package className="w-4 h-4 text-outline" />}
          label="Montant"
          value={
            <span className="text-primary font-semibold">
              {formatPrice(p.totalAmount)}
            </span>
          }
        />
      </>
    );
  } else {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/40" />
      <div
        className="relative bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-xl w-full max-w-sm p-4 sm:p-6 flex flex-col gap-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {icon}
            <h3 className="text-base font-semibold text-on-surface">{title}</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-outline hover:text-on-surface hover:bg-surface-container-low transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col gap-3">
          {body}
          <p className="text-xs text-outline text-right">
            {formatRelativeTime(notification.createdAt)}
          </p>
        </div>

        <Link
          href={actionHref}
          onClick={onNavigate}
          className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-primary text-on-primary text-sm font-medium hover:opacity-90 transition-opacity"
        >
          <ExternalLink className="w-4 h-4" />
          {actionLabel}
        </Link>
      </div>
    </div>
  );
}
