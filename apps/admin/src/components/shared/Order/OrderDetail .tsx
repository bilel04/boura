"use client";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api/axios";
import { PaymentStatusBadge } from "./PaymentStatusBadget";
import { formatPrice } from "@/lib/format";
import { STATUS_TRANSITIONS } from "@/lib/order-status.config";
import { useOrder } from "@/queries/orders";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  AlertTriangle,
  ArrowLeft,
  Mail,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  SearchX,
  User,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { OrderPaymentsPanel } from "./OrderPaymentsPanel";
import { OrderStatusTimeline } from "./OrderStatusTimeline";
import { OrderStatusBadge } from "./StatusBadge";

const ConfirmDraftModal = dynamic(
  () => import("./ConfirmDraftModal").then((mod) => mod.ConfirmDraftModal),
  {
    ssr: false,
  },
);

const UpdateStatusModal = dynamic(
  () => import("./UpdateStatusModal").then((mod) => mod.UpdateStatusModal),
  {
    ssr: false,
  },
);

interface OrderDetailProps {
  readonly orderId: string;
}

export function OrderDetail({ orderId }: OrderDetailProps) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const { data: order, isLoading, isError, error, refetch } = useOrder(orderId);

  if (isLoading) return <OrderDetailSkeleton />;

  if (isError || !order) {
    const is404 = error instanceof ApiError && error.statusCode === 404;
    return (
      <div
        className="flex flex-col items-center justify-center py-24 text-center gap-4"
        style={{ animation: "fade-in-up 0.4s ease-out both" }}
      >
        <div className="rounded-full bg-muted p-5">
          {is404 ? (
            <SearchX className="h-8 w-8 text-muted-foreground" />
          ) : (
            <AlertTriangle className="h-8 w-8 text-destructive" />
          )}
        </div>
        <div className="space-y-1">
          <p className="text-base font-semibold text-foreground">
            {is404 ? "Commande introuvable" : "Impossible de charger la commande"}
          </p>
          <p className="text-sm text-muted-foreground max-w-xs">
            {is404
              ? "Vérifiez que l'URL est correcte ou que la commande existe."
              : "Une erreur est survenue. Vérifiez votre connexion et réessayez."}
          </p>
        </div>
        {!is404 && <Button onClick={() => void refetch()}>Réessayer</Button>}
        <Button
          variant="outline"
          onClick={() => router.push("/orders")}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Retour
        </Button>
      </div>
    );
  }

  const canChangeStatus = STATUS_TRANSITIONS[order.status].length > 0;

  return (
    <>
      {/* Header */}
      <div
        className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
        style={{ animation: "fade-in-up 0.35s ease-out both" }}
      >
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => router.push("/orders")}
            aria-label="Retour aux commandes"
            className="min-h-11 min-w-11 shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-heading text-2xl font-semibold text-primary sm:text-3xl">
                Commande #{order.orderNumber}
              </h1>
              <OrderStatusBadge status={order.status} />
              <PaymentStatusBadge status={order.paymentStatus} />
            </div>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Passée le{" "}
              {format(new Date(order.createdAt), "d MMMM yyyy à HH:mm", {
                locale: fr,
              })}
            </p>
          </div>
        </div>

        {order.status === "DRAFT" ? (
          <Button
            onClick={() => setConfirmModalOpen(true)}
            className="w-full sm:w-auto hover:bg-primary-container transition-colors"
          >
            <Package className="mr-2 h-4 w-4" />
            Choisir les articles et confirmer
          </Button>
        ) : (
          canChangeStatus && (
            <Button
              onClick={() => setModalOpen(true)}
              className="w-full sm:w-auto hover:bg-primary-container transition-colors"
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Changer le statut
            </Button>
          )
        )}
      </div>

      {Number(order.depositAmount) > 0 && (
        <dl className="mb-6 grid gap-4 rounded-2xl border bg-card p-5 sm:grid-cols-3">
          <div><dt>Acompte reçu</dt><dd className="font-semibold tabular-nums">{formatPrice(order.depositAmount)}</dd></div>
          <div><dt>Total encaissé</dt><dd className="font-semibold tabular-nums">{formatPrice(order.paidAmount)}</dd></div>
          <div><dt>Reste à payer</dt><dd className="font-semibold text-primary tabular-nums">{order.status === "DRAFT" ? "À confirmer" : formatPrice(Math.max(0, order.finalAmount - order.paidAmount))}</dd></div>
        </dl>
      )}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Colonne gauche — articles + livraison */}
        <div className="space-y-6 lg:col-span-2">
          {/* Articles */}
          <div
            className="rounded-xl border bg-card"
            style={{ animation: "fade-in-up 0.4s ease-out 0.05s both" }}
          >
            <div className="flex items-center gap-2 border-b px-4 py-3">
              <Package className="h-4 w-4 text-muted-foreground" />
              <h2 className="font-semibold text-sm">
                Articles ({order.items?.length ?? 0})
              </h2>
            </div>

            {order.items && order.items.length > 0 ? (
              <div className="divide-y">
                {order.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-4 px-4 py-3"
                  >
                    {item.bouquetImage ? (
                      <img
                        src={item.bouquetImage}
                        alt={item.bouquetName}
                        className="h-14 w-14 rounded-lg object-cover shrink-0 border"
                      />
                    ) : (
                      <div className="h-14 w-14 rounded-lg bg-muted shrink-0 flex items-center justify-center">
                        <Package className="h-5 w-5 text-muted-foreground" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {item.bouquetName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatPrice(item.unitPrice)} × {item.quantity}
                      </p>
                    </div>
                    <span className="text-sm font-semibold shrink-0">
                      {formatPrice(item.subtotal)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              // Commande DRAFT sans articles
              <div className="flex flex-col items-center justify-center py-8 text-center text-muted-foreground">
                <Package className="h-8 w-8 mb-2 opacity-30" />
                <p className="text-sm">Aucun article sélectionné</p>
                <p className="text-xs mt-1">
                  Le client choisira son bouquet ultérieurement
                </p>
              </div>
            )}

            {order.items && order.items.length > 0 && (
              <div className="border-t px-4 py-3 flex justify-between items-center">
                <span className="text-sm font-medium">Total</span>
                <span className="text-base font-bold">
                  {formatPrice(order.totalAmount)}
                </span>
              </div>
            )}
          </div>

          {/* Livraison */}
          <div
            className="rounded-xl border bg-card"
            style={{ animation: "fade-in-up 0.4s ease-out 0.1s both" }}
          >
            <div className="flex items-center gap-2 border-b px-4 py-3">
              <MapPin className="h-4 w-4 text-muted-foreground" />
              <h2 className="font-semibold text-sm">
                Informations de livraison
              </h2>
            </div>
            <div className="px-4 py-4 space-y-2">
              <p className="text-sm">
                Type :{" "}
                {order.deliveryType === "MAGASIN"
                  ? "Retrait en magasin"
                  : "Livraison à domicile"}
              </p>
              {order.deliveryAddress && (
                <p className="text-sm">{order.deliveryAddress}</p>
              )}
              {order.deliveryZone && (
                <p className="text-sm">{order.deliveryZone}</p>
              )}
              {order.deliveryDate && (
                <p className="text-sm text-muted-foreground">
                  Date :{" "}
                  {format(new Date(order.deliveryDate), "d MMMM yyyy", {
                    locale: fr,
                  })}
                  {order.deliveryTime && ` à ${order.deliveryTime}`}
                </p>
              )}
              {order.deliveryNotes && (
                <p className="text-xs text-muted-foreground italic">
                  Note : {order.deliveryNotes}
                </p>
              )}
            </div>
          </div>

          {/* Paiements — intégré dans la colonne gauche sur mobile */}
          <div className="lg:hidden">
            <OrderPaymentsPanel order={order} />
          </div>
        </div>

        {/* Colonne droite — client + timeline + paiements */}
        <div className="space-y-6">
          {/* Client */}
          <div
            className="rounded-xl border bg-card"
            style={{ animation: "fade-in-up 0.4s ease-out 0.08s both" }}
          >
            <div className="flex items-center gap-2 border-b px-4 py-3">
              <User className="h-4 w-4 text-muted-foreground" />
              <h2 className="font-semibold text-sm">Client</h2>
            </div>
            <div className="px-4 py-4 space-y-3">
              <p className="text-sm font-medium">{order.customerName}</p>
              {order.customerEmail && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Mail className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{order.customerEmail}</span>
                </div>
              )}
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Phone className="h-3.5 w-3.5 shrink-0" />
                <span>{order.customerPhone}</span>
              </div>
            </div>
          </div>

          {/* Timeline */}
          <div
            className="rounded-xl border bg-card"
            style={{ animation: "fade-in-up 0.4s ease-out 0.14s both" }}
          >
            <div className="flex items-center gap-2 border-b px-4 py-3">
              <RefreshCw className="h-4 w-4 text-muted-foreground" />
              <h2 className="font-semibold text-sm">Suivi de commande</h2>
            </div>
            <div className="px-4 py-4">
              <OrderStatusTimeline order={order} />
            </div>
          </div>

          {/* Paiements — colonne droite sur desktop */}
          <div className="hidden lg:block">
            <OrderPaymentsPanel order={order} />
          </div>
        </div>
      </div>

      <UpdateStatusModal
        order={order}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
      />
      <ConfirmDraftModal
        order={order}
        open={confirmModalOpen}
        onClose={() => setConfirmModalOpen(false)}
      />
    </>
  );
}

function OrderDetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Skeleton className="h-9 w-9 rounded-lg" />
        <div className="space-y-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-36" />
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <Skeleton className="h-48 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
        </div>
        <div className="space-y-4">
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-48 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
