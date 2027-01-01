"use client";

import { Fold } from "@/components/shared/Fold";
import { Header } from "@/components/shared/Header/Header";
import { EmptyState, ListError } from "@/components/shared/LoadState";
import { SHOP_LABELS } from "@/components/shared/ShopSelect";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api/axios";
import { orderStatusLabel } from "@/lib/order-status.config";
import { formatDate, formatPrice } from "@/lib/format";
import { lastOrderListHref } from "@/lib/order-list";
import { useOrder } from "@/queries/orders";
import type { Order } from "@/types";
import { Gift, Lock, Package, SearchX } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { CancelOrder } from "./CancelOrder";
import { CustomerMessage } from "./CustomerMessage";
import { MoveOrder } from "./MoveOrder";
import { OrderNow } from "./OrderNow";
import { OrderPaymentsPanel } from "./OrderPaymentsPanel";
import { OrderStatusActions } from "./OrderStatusActions";
import { OrderStatusTimeline } from "./OrderStatusTimeline";
import { awaitsMandate, OrderTransfers } from "./OrderTransfers";
import { WorkshopNote } from "./WorkshopNote";

interface OrderDetailProps {
  readonly orderId: string;
  /** Message WhatsApp à proposer à l'ouverture, après une réservation. */
  readonly initialMessage?: string;
}

// La dernière liste vue ne change pas pendant qu'on lit la fiche
const noChange = () => () => {};

/** La fin de la référence : ce que l'équipe dit à voix haute. */
const shortReference = (order: Order) => order.orderNumber.split("-").pop();

export function OrderDetail({ orderId, initialMessage }: OrderDetailProps) {
  const [message, setMessage] = useState<string | null>(initialMessage ?? null);
  const backHref = useSyncExternalStore(noChange, lastOrderListHref, () => "/orders");
  const { data: order, isLoading, isError, error, refetch } = useOrder(orderId);

  function closeMessage() {
    setMessage(null);
    // Un rechargement ne rouvre pas le dialogue
    if (initialMessage) window.history.replaceState(window.history.state, "", `/orders/${orderId}`);
  }

  if (isLoading)
    return (
      <>
        <Header title="Commande" backHref={backHref} />
        <main className="bg-herbier-canvas px-4 pt-2 sm:px-6">
          <OrderDetailSkeleton />
        </main>
      </>
    );

  if (isError || !order) {
    const is404 = error instanceof ApiError && error.statusCode === 404;
    return (
      <>
        <Header title="Commande" backHref={backHref} />
        <main className="bg-herbier-canvas px-4 py-6 sm:px-6">
          {is404 ? (
            <EmptyState title="Commande introuvable" text="Elle n’existe pas ou le lien est faux." icon={SearchX}>
              <Button asChild variant="outline">
                <Link href="/orders">Voir les commandes</Link>
              </Button>
            </EmptyState>
          ) : (
            <ListError title="Impossible de charger la commande" onRetry={() => void refetch()} />
          )}
        </main>
      </>
    );
  }

  const isDraft = order.status === "DRAFT";
  const mandate = awaitsMandate(order);
  const closed = ["DELIVERED", "CANCELLED"].includes(order.status);

  return (
    <>
      <Header
        title={`Commande n° ${shortReference(order)}`}
        subtitle={`${order.orderNumber} · ${order.customerName}`}
        backHref={backHref}
      />
      {/* La carte argent longe toute la colonne ; sur mobile elle suit la carte « maintenant » */}
      <main className="grid min-w-0 gap-3 bg-herbier-canvas px-4 pt-2 pb-6 sm:px-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:grid-rows-[repeat(8,auto)_1fr] lg:gap-x-4">
        <section
          aria-label="Suivi de commande"
          className="min-w-0 rounded-2xl border border-primary bg-card p-4 lg:col-start-1"
        >
          <OrderNow order={order} />
          {/* Un mandat attendu monte sous le créneau : c'est l'action à faire */}
          {mandate && <OrderTransfers order={order} />}
          <OrderStatusActions key={order.id} order={order}>
            {!isDraft && !closed && (
              <MoveOrder key={`${order.id}-${order.slotId}-${order.deliveryDate}`} order={order}
                onMoved={() => setMessage("MOVED")} />
            )}
            <CancelOrder key={order.id} order={order} />
          </OrderStatusActions>
          {!mandate && <OrderTransfers order={order} />}
        </section>

        <div className="min-w-0 self-start lg:col-start-2 lg:row-span-9 lg:row-start-1">
          <OrderPaymentsPanel order={order} />
        </div>

        <CustomerMessage order={order} open={message} onOpen={() => setMessage("")} onClose={closeMessage} />

        {order.notes && (
          <section aria-labelledby="internal-note" className="min-w-0 space-y-1 self-start rounded-2xl border border-dashed bg-card p-4 text-sm lg:col-start-1">
            <h2 id="internal-note" className="flex items-center gap-2 font-heading text-lg text-mauve">
              <Lock aria-hidden className="size-5" />
              Note interne
            </h2>
            <p className="break-words whitespace-pre-wrap">{order.notes}</p>
            <p className="text-muted-foreground">Visible par l’équipe. Jamais reprise dans un message.</p>
          </section>
        )}

        {!closed && (
          <section aria-label="Consigne pour l’atelier" className="min-w-0 self-start rounded-2xl border bg-card px-4 py-2 text-sm lg:col-start-1">
            <WorkshopNote key={`${order.id}-${order.workshopNote ?? ""}`} order={order} />
          </section>
        )}

        {order.isGift && <GiftCard order={order} />}

        <section aria-label={recipientTitle(order)} className="min-w-0 self-start lg:col-start-1">
          <Fold title={recipientTitle(order)}
            summary={order.deliveryType === "MAGASIN" ? `Boutique de ${SHOP_LABELS[order.shop]}` : order.deliveryAddress || order.deliveryZone || ""}>
            <Delivery order={order} />
          </Fold>
        </section>

        <section aria-label="Articles" className="min-w-0 self-start lg:col-start-1">
          <Articles order={order} />
        </section>

        {!isDraft && (
          <section aria-label="Historique de la commande" className="min-w-0 self-start lg:col-start-1">
            <Fold title="Suivi" summary={<LastStep order={order} />} defaultOpen={false}>
              <OrderStatusTimeline order={order} />
            </Fold>
          </section>
        )}
      </main>
    </>
  );
}

function LastStep({ order }: { readonly order: Order }) {
  const label = orderStatusLabel(order.status, order.deliveryType);
  const event = order.statusHistory?.findLast((entry) => entry.status === order.status);
  if (!event) return label;
  return `${label} le ${formatDate(event.changedAt, "d MMM · HH:mm")}`;
}

function GiftCard({ order }: { readonly order: Order }) {
  return (
    <section aria-label="Cadeau" className="min-w-0 space-y-1 self-start rounded-2xl bg-rose-soft p-4 text-sm lg:col-start-1">
      <h2 className="flex items-center gap-2 font-heading text-lg text-mauve">
        <Gift aria-hidden className="size-5" />
        Cadeau
      </h2>
      {(order.recipientName || order.recipientPhone) && (
        <p className="font-semibold break-words">
          {order.recipientName && `Pour ${order.recipientName}`}
          {order.recipientName && order.recipientPhone && " · "}
          {order.recipientPhone && (
            <a className="underline" href={`tel:${order.recipientPhone}`}>{order.recipientPhone}</a>
          )}
        </p>
      )}
      {order.cardMessage && (
        <p className="font-heading text-base break-words whitespace-pre-wrap italic">« {order.cardMessage} »</p>
      )}
      {order.cardAnonymous && <p className="font-semibold text-destructive">Ne pas dire qui offre</p>}
    </section>
  );
}

const recipientTitle = (order: Order) =>
  order.deliveryType === "MAGASIN" ? "Client et retrait" : "Client et livraison";

const partTitle = "text-xs font-semibold tracking-wide text-muted-foreground uppercase";

/** Qui commande, puis où va la commande. La date et le créneau sont en haut de la fiche. */
function Delivery({ order }: { readonly order: Order }) {
  const pickup = order.deliveryType === "MAGASIN";
  return (
    <div className="space-y-4 text-sm">
      <div className="space-y-1">
        <h3 className={partTitle}>Client</h3>
        <p className="font-semibold break-words">{order.customerName}</p>
        {order.customerPhone && <p>{order.customerPhone}</p>}
        {order.customerEmail && <p className="break-all text-muted-foreground">{order.customerEmail}</p>}
      </div>
      <div className="space-y-1">
        <h3 className={partTitle}>{pickup ? "Retrait" : "Livraison"}</h3>
        {pickup ? (
          <p>Boutique de {SHOP_LABELS[order.shop]}</p>
        ) : (
          <>
            {order.deliveryAddress && <p className="break-words">{order.deliveryAddress}</p>}
            <p className="break-words">
              {order.deliveryZone && `Zone : ${order.deliveryZone} · `}préparée à {SHOP_LABELS[order.shop]}
            </p>
          </>
        )}
        {order.deliveryNotes && <p className="break-words text-muted-foreground">Note : {order.deliveryNotes}</p>}
      </div>
    </div>
  );
}

function Articles({ order }: { readonly order: Order }) {
  const count = order.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0;
  const total = `${formatPrice(order.totalAmount)}${order.deliveryPrice ? " avec livraison" : ""}`;
  return (
    <Fold title="Articles" summary={`${count} article${count > 1 ? "s" : ""} · ${total}`}>
      {order.items?.length ? (
        <>
          <ul className="divide-y">
            {order.items.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-2.5 py-3">
                {item.bouquetImage ? (
                  <img src={item.bouquetImage} alt="" className="hidden size-11 shrink-0 rounded-xl object-cover sm:block" />
                ) : (
                  <div className="hidden size-11 shrink-0 place-items-center rounded-t-full rounded-b-lg bg-[var(--secondary-container)] text-primary sm:grid">
                    <Package aria-hidden className="size-5" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold break-words">{item.bouquetName}</p>
                  <p className="text-xs text-muted-foreground">
                    {item.quantity} × {formatPrice(item.unitPrice)}
                  </p>
                </div>
                <strong className="text-sm tabular-nums">{formatPrice(item.subtotal)}</strong>
              </li>
            ))}
          </ul>
          {Boolean(order.deliveryPrice) && (
            <div className="flex justify-between gap-2 border-t py-2 text-sm">
              <span>Livraison</span>
              <span className="tabular-nums">{formatPrice(order.deliveryPrice ?? 0)}</span>
            </div>
          )}
          <div className="flex justify-between gap-2 border-t pt-3">
            <span className="font-heading text-lg">Total</span>
            <strong className="tabular-nums">{formatPrice(order.totalAmount)}</strong>
          </div>
        </>
      ) : (
        <p className="text-center text-sm text-muted-foreground">Aucun article sélectionné</p>
      )}
    </Fold>
  );
}

function OrderDetailSkeleton() {
  return (
    <div role="status" aria-label="Chargement de la commande" className="grid gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="space-y-3">
        <Skeleton className="h-48 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}
