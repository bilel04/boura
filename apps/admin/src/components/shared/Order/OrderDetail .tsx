"use client";

import { SHOP_LABELS } from "@/components/shared/ShopSelect";
import { Header } from "@/components/shared/Header/Header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api/axios";
import { formatPrice } from "@/lib/format";
import { useOrder } from "@/queries/orders";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { useState } from "react";
import { AlertTriangle, ChevronRight, Package, SearchX } from "lucide-react";
import { CustomerMessage } from "./CustomerMessage";
import { MoveOrder } from "./MoveOrder";
import { OrderPaymentsPanel } from "./OrderPaymentsPanel";
import { OrderStatusActions } from "./OrderStatusActions";
import { OrderStatusTimeline } from "./OrderStatusTimeline";
import { CancelOrder } from "./CancelOrder";
import { OrderNow } from "./OrderNow";
import { WorkshopNote } from "./WorkshopNote";
import { awaitsMandate, OrderTransfers } from "./OrderTransfers";

interface OrderDetailProps {
  readonly orderId: string;
  /** Message WhatsApp à proposer à l'ouverture, après une réservation. */
  readonly initialMessage?: string;
}

export function OrderDetail({ orderId, initialMessage }: OrderDetailProps) {
  const [message, setMessage] = useState<string | null>(initialMessage ?? null);
  const { data: order, isLoading, isError, error, refetch } = useOrder(orderId);

  function closeMessage() {
    setMessage(null);
    // Un rechargement ne rouvre pas le dialogue
    if (initialMessage) window.history.replaceState(window.history.state, "", `/orders/${orderId}`);
  }

  if (isLoading)
    return (
      <>
        <Header title="Commande" backHref="/orders" />
        <main className="bg-herbier-canvas px-4 pt-2 sm:px-6">
          <OrderDetailSkeleton />
        </main>
      </>
    );

  if (isError || !order) {
    const is404 = error instanceof ApiError && error.statusCode === 404;
    return (
      <>
        <Header title="Commande" backHref="/orders" />
        <main
          className="flex flex-col items-center justify-center gap-4 bg-herbier-canvas px-4 py-24 text-center"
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
              {is404
                ? "Commande introuvable"
                : "Impossible de charger la commande"}
            </p>
            <p className="text-sm text-muted-foreground max-w-xs">
              {is404
                ? "Vérifiez que l'URL est correcte ou que la commande existe."
                : "Une erreur est survenue. Vérifiez votre connexion et réessayez."}
            </p>
          </div>
          {!is404 && <Button onClick={() => void refetch()}>Réessayer</Button>}
        </main>
      </>
    );
  }

  const isDraft = order.status === "DRAFT";
  const mandate = awaitsMandate(order);
  const count = order.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0;

  return (
    <>
      <Header
        title={`Commande ${order.orderNumber}`}
        backHref="/orders"
        date={order.createdAt}
      />
      <main className="grid min-w-0 gap-3 bg-herbier-canvas px-4 pt-2 pb-6 sm:px-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-4">
        <section
          aria-label="Suivi de commande"
          className="rounded-2xl border bg-card p-4 lg:col-span-2"
        >
          <OrderNow order={order} />
          {/* Un mandat attendu monte sous la somme : c'est l'action à faire */}
          {mandate && <OrderTransfers order={order} />}
          <OrderStatusActions key={order.id} order={order} />
          {!mandate && <OrderTransfers order={order} />}
          <CustomerMessage order={order} open={message} onOpen={() => setMessage("")} onClose={closeMessage} />
          {!isDraft && (
            <details className="group mt-2 border-t">
              <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-medium">
                Suivi
                <ChevronRight aria-hidden className="size-4 transition-transform group-open:rotate-90" />
              </summary>
              <OrderStatusTimeline order={order} />
            </details>
          )}
        </section>

        <div className="min-w-0 self-start lg:col-start-2 lg:row-span-2 lg:row-start-2">
          <OrderPaymentsPanel order={order} />
        </div>

        <section
          aria-label="Client et livraison"
          className="grid min-w-0 self-start divide-y rounded-2xl border bg-card sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:col-start-1 lg:row-start-2"
        >
          <div className="min-w-0 space-y-1.5 p-4 text-sm">
            <h2 className="font-heading text-lg text-primary">Client</h2>
            <p className="break-words font-semibold">{order.customerName}</p>
            {order.customerEmail && (
              <p className="break-all text-muted-foreground">{order.customerEmail}</p>
            )}
            {order.customerPhone && <p>{order.customerPhone}</p>}
          </div>
          <div className="min-w-0 space-y-1.5 p-4 text-sm">
            <h2 className="font-heading text-lg text-primary">Livraison</h2>
            <p className="font-semibold">
              {order.deliveryType === "MAGASIN" ? "Retrait en magasin" : "Livraison à domicile"}
            </p>
            <details>
              <summary className="flex min-h-11 cursor-pointer items-center break-words text-primary underline">
                {order.deliveryAddress || `Préparée à ${SHOP_LABELS[order.shop]}`}
              </summary>
              <p>Préparée à {SHOP_LABELS[order.shop]}</p>
              {order.deliveryZone && <p className="break-words">{order.deliveryZone}</p>}
              {order.deliveryDate && (
                <p>
                  {format(new Date(order.deliveryDate), "d MMMM yyyy", { locale: fr })}
                  {order.slotStart && order.slotEnd
                    ? `, de ${order.slotStart} à ${order.slotEnd}`
                    : order.deliveryTime && ` à ${order.deliveryTime}`}
                </p>
              )}
            </details>
            {order.isGift && (
              <div className="space-y-1 rounded-xl bg-[var(--secondary-container)] p-3">
                <p className="font-semibold">Cadeau{order.cardAnonymous && " · sans nom de l’acheteur"}</p>
                {order.recipientName && <p className="break-words">Pour {order.recipientName}</p>}
                {order.recipientPhone && (
                  <a className="block underline" href={`tel:${order.recipientPhone}`}>
                    {order.recipientPhone}
                  </a>
                )}
                {order.cardMessage && <p className="whitespace-pre-wrap break-words">« {order.cardMessage} »</p>}
              </div>
            )}
            {order.deliveryNotes && (
              <p className="break-words text-muted-foreground">
                Note : {order.deliveryNotes}
              </p>
            )}
            {order.notes && (
              <p className="break-words text-muted-foreground">
                Note interne : {order.notes}
              </p>
            )}
            {!["DELIVERED", "CANCELLED"].includes(order.status) && (
              <WorkshopNote key={`${order.id}-${order.workshopNote ?? ""}`} order={order} />
            )}
            {!["DRAFT", "DELIVERED", "CANCELLED"].includes(order.status) && (
              <MoveOrder key={`${order.id}-${order.slotId}-${order.deliveryDate}`} order={order}
                onMoved={() => setMessage("MOVED")} />
            )}
          </div>
        </section>

        <section
          aria-labelledby="order-items"
          className="min-w-0 self-start rounded-2xl border bg-card lg:col-start-1 lg:row-start-3"
        >
          <details className="group">
          <summary className="flex min-h-11 cursor-pointer flex-wrap items-baseline gap-x-2 px-4 py-3">
            <h2 id="order-items" className="font-heading text-lg text-primary">Articles</h2>
            <span className="text-sm text-muted-foreground">
              {count} article{count > 1 ? "s" : ""} · {formatPrice(order.totalAmount)}
              {order.deliveryPrice ? " avec livraison" : ""}
            </span>
            <ChevronRight aria-hidden className="ml-auto size-4 self-center transition-transform group-open:rotate-90" />
          </summary>
          {order.items?.length ? (
            <>
              <ul className="divide-y px-4">
                {order.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center gap-2.5 py-3"
                  >
                    {item.bouquetImage ? (
                      <img
                        src={item.bouquetImage}
                        alt=""
                        className="hidden size-11 shrink-0 rounded-xl object-cover sm:block"
                      />
                    ) : (
                      <div className="hidden size-11 shrink-0 place-items-center rounded-t-full rounded-b-lg bg-[var(--secondary-container)] text-primary sm:grid">
                        <Package aria-hidden className="size-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-semibold">
                        {item.bouquetName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.quantity} × {formatPrice(item.unitPrice)}
                      </p>
                    </div>
                    <strong className="text-sm tabular-nums">
                      {formatPrice(item.subtotal)}
                    </strong>
                  </li>
                ))}
              </ul>
              {Boolean(order.deliveryPrice) && (
                <div className="flex justify-between gap-2 border-t px-4 py-2 text-sm">
                  <span>Livraison</span>
                  <span className="tabular-nums">{formatPrice(order.deliveryPrice ?? 0)}</span>
                </div>
              )}
              <div className="flex justify-between gap-2 border-t px-4 py-3">
                <span className="font-heading text-lg">Total</span>
                <strong className="tabular-nums">
                  {formatPrice(order.totalAmount)}
                </strong>
              </div>
            </>
          ) : (
            <div className="p-4 text-center">
              <p className="text-sm text-muted-foreground">
                Aucun article sélectionné
              </p>
            </div>
          )}
          </details>
        </section>

        <CancelOrder key={order.id} order={order} />
      </main>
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
