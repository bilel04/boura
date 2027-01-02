"use client";

import { EmptyState, ListError } from "@/components/shared/LoadState";
import { Notice } from "@/components/shared/Notice";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/shared/Pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SHOP_LABELS, SHOP_ROW_CLASSES } from "@/components/shared/ShopSelect";
import { useSearchInAddress } from "@/hooks/useSearchInAddress";
import { formatDeliveryDay, formatInstantHour, formatMoment, formatPrice } from "@/lib/format";
import { depositLabel, orderMention } from "@/lib/order-mention";
import { openEntry, usePendingEntry } from "@/lib/pending-entry";
import { ORDER_STATUS_CONFIG } from "@/lib/order-status.config";
import { PAYMENT_STATUS_CONFIG } from "@/lib/payment-status.config";
import {
  DEFAULT_ORDER_CRITERIA,
  EMPTY_ORDER_LIST,
  orderListHref,
  orderListQuery,
  parseOrderList,
  rememberOrderList,
  type OrderCriteria,
  type OrderListState,
} from "@/lib/order-list";
import { cn } from "@/lib/utils";
import { useAllOrders } from "@/queries/orders";
import type { Order, OrderFilters } from "@/types";
import { Banknote, Check, Inbox, MessageCircle, Plus, RefreshCw, Search, SearchX, SlidersHorizontal, TriangleAlert, WifiOff, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { PaymentStatusBadge } from "./PaymentStatusBadget";
import { PendingEntryCard } from "./PendingEntryCard";
import { OrderStatusBadge } from "./StatusBadge";
import {
  DELIVERY_DATES,
  getDeliveryDateRange,
  OrderDeliveryFields,
  OrderStatusFields,
} from "./OrderFilterFields";

const LIMIT = 10;

/** Le montant d'une pré-commande n'est pas arrêté. */
const total = (order: Order) => `${order.status === "DRAFT" ? "≈ " : ""}${formatPrice(order.finalAmount)}`;

/** Écrit l'état de la liste dans l'adresse ; Next met alors l'écran à jour. */
function write(patch: Partial<OrderListState>) {
  // Après un retour du navigateur, l'adresse n'est plus la nôtre
  if (window.location.pathname !== "/orders") return;
  const current = parseOrderList(new URLSearchParams(window.location.search));
  const query = orderListQuery({ ...current, ...patch });
  // Mémorisée tout de suite : si l'on quitte la page, l'écran ne se met plus à jour
  rememberOrderList(query);
  window.history.replaceState(null, "", orderListHref(query));
}

export function OrdersTable() {
  const router = useRouter();
  const params = useSearchParams();
  const { search: urlSearch, criteria, page } = parseOrderList(new URLSearchParams(params));
  const search = useSearchInAddress(urlSearch, (value) => write({ search: value, page: 1 }));
  const [draftFilters, setDraftFilters] = useState<OrderCriteria | null>(null);

  useEffect(() => rememberOrderList(params.toString()), [params]);

  const dateRange = criteria.delivery
    ? getDeliveryDateRange(criteria.delivery)
    : null;

  const filters: OrderFilters = {
    search: urlSearch || undefined,
    status: criteria.status === "all" ? undefined : criteria.status,
    paymentStatus:
      criteria.paymentStatus === "all" ? undefined : criteria.paymentStatus,
    deliveryDateFrom: dateRange?.from,
    deliveryDateTo: dateRange?.to,
    refundPending: criteria.refundPending,
    toDeliver: criteria.toDeliver,
    shop: criteria.shop === "all" ? undefined : criteria.shop,
    page,
    limit: LIMIT,
  };

  const { data, isLoading, isError, refetch, dataUpdatedAt, fetchStatus } = useAllOrders(filters);
  const offline = fetchStatus === "paused";
  const failed = (isError || offline) && !data;
  // La liste reste lisible, mais elle date : on le dit, filtres intacts
  const stale = Boolean(data) && (isError || offline);
  const updatedAt = dataUpdatedAt ? formatInstantHour(new Date(dataUpdatedAt).toISOString()) : "";
  const pendingSale = usePendingEntry("sale");
  const pendingReservation = usePendingEntry("reservation");

  // Une page qui n'existe plus (commande annulée, ancien lien) ramène à la dernière
  const lastPage = data?.total ? Math.ceil(data.total / LIMIT) : 0;
  useEffect(() => {
    if (lastPage && page > lastPage) write({ page: lastPage });
  }, [lastPage, page]);

  function applyCriteria(next: OrderCriteria) {
    write({ criteria: next, page: 1 });
  }

  const activeCriteriaCount =
    Number(criteria.status !== "all") +
    Number(criteria.paymentStatus !== "all") +
    Number(criteria.delivery !== null) +
    Number(criteria.shop !== "all") +
    Number(criteria.refundPending) +
    Number(criteria.toDeliver);
  const filtered = Boolean(urlSearch || activeCriteriaCount);

  // Les filtres repliés sur mobile restent visibles, et se retirent un par un
  const chips = [
    criteria.status !== "all" && { label: ORDER_STATUS_CONFIG[criteria.status].label, without: { status: "all" as const } },
    criteria.paymentStatus !== "all" && { label: PAYMENT_STATUS_CONFIG[criteria.paymentStatus].label, without: { paymentStatus: "all" as const } },
    criteria.delivery !== null && { label: DELIVERY_DATES.find((date) => date.id === criteria.delivery)!.label, without: { delivery: null } },
    criteria.shop !== "all" && { label: SHOP_LABELS[criteria.shop], without: { shop: "all" as const } },
    criteria.refundPending && { label: "À rembourser", without: { refundPending: false } },
    criteria.toDeliver && { label: "À livrer", without: { toDeliver: false } },
  ].filter((chip) => chip !== false);

  function resetFilters() {
    search.clear();
    write(EMPTY_ORDER_LIST);
  }

  return (
    <div className="space-y-4 w-full">
      {[pendingSale, pendingReservation].map(
        (entry) => entry && !entry.sending && <PendingEntryCard key={entry.clientRequestId} entry={entry} />,
      )}
      <Dialog
        open={draftFilters !== null}
        onOpenChange={(open) => setDraftFilters(open ? criteria : null)}
      >
        <div className="space-y-3">
          <div className="flex min-w-0 items-center gap-2 lg:gap-3">
            <div className="relative min-w-0 flex-1">
              <Search
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                placeholder="Référence ou client…"
                value={search.text}
                onChange={(event) => search.type(event.target.value)}
                aria-label="Rechercher une commande"
                className="min-h-11 border-herbier-field pl-9"
              />
            </div>
            <div className="hidden min-w-0 lg:block lg:w-[36rem]">
              <OrderStatusFields
                compact
                criteria={criteria}
                onChange={applyCriteria}
              />
            </div>
            <DialogTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className="min-h-11 shrink-0 rounded-full lg:hidden"
                aria-label={
                  activeCriteriaCount
                    ? `Filtres · ${activeCriteriaCount} actif${activeCriteriaCount === 1 ? "" : "s"}`
                    : "Filtres"
                }
              >
                <SlidersHorizontal aria-hidden className="size-4" /> Filtres
                {activeCriteriaCount > 0 && (
                  <span
                    aria-hidden
                    className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground"
                  >
                    {activeCriteriaCount}
                  </span>
                )}
              </Button>
            </DialogTrigger>
          </div>
          <div className="hidden lg:block">
            <OrderDeliveryFields
              compact
              criteria={criteria}
              onChange={applyCriteria}
            />
          </div>
        </div>
        {draftFilters && (
          <DialogContent
            showCloseButton={false}
            className="top-auto right-0 bottom-0 left-0 flex max-h-[calc(100dvh-2rem)] max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-t-2xl rounded-b-none bg-herbier-canvas p-0 sm:right-auto sm:bottom-4 sm:left-1/2 sm:max-w-md sm:-translate-x-1/2 sm:rounded-xl"
          >
            <header className="flex shrink-0 items-start justify-between gap-3 border-b bg-card p-4">
              <div className="space-y-1">
                <DialogTitle className="font-heading text-xl text-primary">
                  Filtres
                </DialogTitle>
                <DialogDescription>
                  Affiner la liste des commandes
                </DialogDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                className="size-11 shrink-0 rounded-full"
                aria-label="Fermer les filtres"
                onClick={() => setDraftFilters(null)}
              >
                <X aria-hidden className="size-4" />
              </Button>
            </header>
            <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain p-4">
              <OrderStatusFields
                criteria={draftFilters}
                onChange={setDraftFilters}
              />
              <OrderDeliveryFields
                criteria={draftFilters}
                onChange={setDraftFilters}
              />
            </div>
            <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <Button
                type="button"
                variant="outline"
                className="min-h-11 rounded-full"
                onClick={() => setDraftFilters(DEFAULT_ORDER_CRITERIA)}
              >
                Réinitialiser
              </Button>
              <Button
                type="button"
                className="min-h-11 rounded-full"
                onClick={() => {
                  applyCriteria(draftFilters);
                  setDraftFilters(null);
                }}
              >
                Voir les résultats
              </Button>
            </footer>
          </DialogContent>
        )}
      </Dialog>
      {chips.length > 0 && (
        <ul aria-label="Filtres actifs" className="flex flex-wrap gap-2 lg:hidden">
          {chips.map((chip) => (
            <li key={chip.label}>
              <Button type="button" variant="outline" className="min-h-11 rounded-full bg-secondary-container"
                aria-label={`Retirer le filtre ${chip.label}`} onClick={() => applyCriteria({ ...criteria, ...chip.without })}>
                {chip.label} <X aria-hidden className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {data && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="status">
            {stale
              ? <Badge tone="ochre" icon={offline ? WifiOff : TriangleAlert}>Mise à jour interrompue</Badge>
              : <Badge tone="teal" icon={Check}>À jour · {updatedAt}</Badge>}
          </div>
          {!stale && (
            <Button type="button" variant="neutral" className="min-h-11 rounded-full" disabled={fetchStatus === "fetching"} onClick={() => void refetch()}>
              <RefreshCw aria-hidden className="size-4" /> Actualiser
            </Button>
          )}
        </div>
      )}
      {stale && (
        <Notice tone="ochre" icon={offline ? WifiOff : TriangleAlert}>
          <p>La liste affichée date de {updatedAt}, dernière actualisation réussie. Vos filtres sont conservés.</p>
          {!offline && (
            <Button type="button" variant="neutral" className="mt-2 min-h-11 rounded-full" disabled={fetchStatus === "fetching"} onClick={() => void refetch()}>
              Réessayer
            </Button>
          )}
        </Notice>
      )}
      {failed ? (
        <ListError title="Impossible de charger les commandes" onRetry={() => void refetch()} />
      ) : data?.data.length === 0 && !data.total ? (
        filtered ? (
          <EmptyState title="Aucun résultat" text="Aucune commande ne correspond à ces filtres." icon={SearchX}>
            <Button type="button" variant="outline" onClick={resetFilters}>Réinitialiser les filtres</Button>
          </EmptyState>
        ) : (
          <EmptyState title="Aucune commande pour le moment" text="Les commandes enregistrées apparaîtront ici." icon={Inbox}>
            <Button type="button" onClick={(event) => openEntry("sale", event.currentTarget)}>
              <Plus aria-hidden /> Commande sur place
            </Button>
          </EmptyState>
        )
      ) : (
      <div className="lg:overflow-hidden lg:rounded-2xl lg:border lg:bg-card">
        {/* Mobile cards */}
        <div
          key={`mobile-${page}-${isLoading}`}
          className="grid gap-2 lg:hidden animate-fade-in-scale"
        >
          {isLoading &&
            Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="space-y-2 rounded-xl border bg-card p-3">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-48" />
                <Skeleton className="h-5 w-20" />
              </div>
            ))}

          {!isLoading &&
            data?.data?.map((order) => (
              <Link
                href={`/orders/${order.id}`}
                key={order.id}
                className={cn("block space-y-1 rounded-xl border p-3 focus-visible:ring-2 focus-visible:ring-inset", SHOP_ROW_CLASSES[order.shop])}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <strong className="min-w-0 break-words">{order.customerName}</strong>
                  <strong className="shrink-0 tabular-nums">{total(order)}</strong>
                </div>
                <p className="text-sm break-words text-muted-foreground">{order.orderNumber} · {SHOP_LABELS[order.shop]}</p>
                <p className="text-sm text-muted-foreground">{order.customerPhone}</p>
                <p className="text-sm">{formatDeliveryDay(order.deliveryDate)}, {order.deliveryType === "MAGASIN" ? "retrait" : "livraison"}</p>
                <div className="flex flex-wrap gap-2">
                  <OrderStatusBadge status={order.status} deliveryType={order.deliveryType} size="sm" />
                  <PaymentStatusBadge status={order.paymentStatus} size="sm" />
                </div>
                {depositLabel(order) && <p className="text-sm">{depositLabel(order)}</p>}
                <Mention order={order} />
              </Link>
            ))}
        </div>

        {/* Desktop table */}
        <div className="hidden lg:block overflow-x-auto">
          <Table className="[&_td]:px-1.5 [&_td:first-child]:pl-3 [&_th]:px-1.5 [&_th:first-child]:pl-3">
            <TableHeader>
              <TableRow>
                <TableHead>Référence</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Livraison</TableHead>
                <TableHead className="text-right">Total (TND)</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead>Paiement</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody
              key={`desktop-${page}-${isLoading}`}
              className="animate-fade-in-scale"
            >
              {isLoading &&
                Array.from({ length: 8 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 6 }).map((_, j) => (
                      <TableCell key={j}>
                        <Skeleton className="h-4 w-full" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              {!isLoading &&
                data?.data?.map((order) => (
                  <TableRow
                    key={order.id}
                    className={cn("cursor-pointer", SHOP_ROW_CLASSES[order.shop])}
                    onClick={() => router.push(`/orders/${order.id}`)}
                  >
                    <TableCell className="font-medium">
                      <Link className="inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline" href={`/orders/${order.id}`} onClick={event => event.stopPropagation()}>{order.orderNumber}</Link>
                      <p className="text-xs font-normal text-muted-foreground">{SHOP_LABELS[order.shop]} · créée {formatMoment(order.createdAt)}</p>
                    </TableCell>
                    {/* Seul le nom passe à la ligne quand la place manque */}
                    <TableCell className="whitespace-normal">
                      <p className="text-sm font-medium">{order.customerName}</p>
                      <p className="text-sm text-muted-foreground">{order.customerPhone}</p>
                      <p className="max-w-40 truncate text-xs text-muted-foreground" title={order.customerEmail ?? undefined}>
                        {order.customerEmail}
                      </p>
                    </TableCell>
                    <TableCell className="text-sm whitespace-nowrap">
                      {formatDeliveryDay(order.deliveryDate)}
                      <p className="text-muted-foreground">{order.deliveryType === "MAGASIN" ? "retrait" : "livraison"}</p>
                    </TableCell>
                    <TableCell className="text-right font-medium whitespace-nowrap tabular-nums">
                      {/* La devise est dite en tête de colonne */}
                      {total(order).replace(/ TND$/, "")}
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <OrderStatusBadge status={order.status} deliveryType={order.deliveryType} size="sm" />
                      <Mention order={order} />
                    </TableCell>
                    <TableCell>
                      <PaymentStatusBadge
                        status={order.paymentStatus}
                        size="sm"
                      />
                      {depositLabel(order) && <p className="text-xs whitespace-nowrap">{depositLabel(order)}</p>}
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </div>
        {data && data.total > 0 && (
          <Pagination page={page} total={data.total} pageSize={LIMIT} noun="commande"
            label="Pages des commandes" onPageChange={(next) => write({ page: next })} />
        )}
      </div>
      )}
    </div>
  );
}

function Mention({ order }: { readonly order: Order }) {
  const mention = orderMention(order);
  if (!mention) return null;
  const Icon = order.status === "DRAFT" ? MessageCircle : Banknote;
  return (
    <p className="mt-1 flex items-start gap-1.5 text-sm font-semibold text-mauve">
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      {mention}
    </p>
  );
}
