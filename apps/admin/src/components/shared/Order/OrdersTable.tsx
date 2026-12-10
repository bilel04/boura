"use client";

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
import { useDebounce } from "@/hooks/useDebounce";
import { formatPrice } from "@/lib/format";
import { useAllOrders } from "@/queries/orders";
import type { OrderFilters } from "@/types";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Inbox,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { CreateDraftOrderModal } from "./CreateDraftOrderModal";
import { CreateWalkInOrderModal } from "./CreateWalkInOrderModal";
import { PaymentStatusBadge } from "./PaymentStatusBadget";
import { OrderStatusBadge } from "./StatusBadge";
import {
  DEFAULT_ORDER_CRITERIA,
  getDeliveryDateRange,
  OrderDeliveryFields,
  OrderStatusFields,
  type OrderCriteria,
} from "./OrderFilterFields";

const LIMIT = 10;

export function OrdersTable() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [criteria, setCriteria] = useState<OrderCriteria>(
    DEFAULT_ORDER_CRITERIA,
  );
  const [draftFilters, setDraftFilters] = useState<OrderCriteria | null>(null);
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search, 400);

  const dateRange = criteria.delivery
    ? getDeliveryDateRange(criteria.delivery)
    : null;

  const filters: OrderFilters = {
    search: debouncedSearch || undefined,
    status: criteria.status === "all" ? undefined : criteria.status,
    paymentStatus:
      criteria.paymentStatus === "all" ? undefined : criteria.paymentStatus,
    deliveryDateFrom: dateRange?.from,
    deliveryDateTo: dateRange?.to,
    page,
    limit: LIMIT,
  };

  const { data, isLoading, isError, refetch } = useAllOrders(filters);
  const totalPages = data ? Math.ceil(data.total / LIMIT) : 1;

  const handleSearchChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setSearch(e.target.value);
      setPage(1);
    },
    [],
  );

  function applyCriteria(next: OrderCriteria) {
    setCriteria(next);
    setPage(1);
  }

  const [draftOpen, setDraftOpen] = useState(false);
  const draftTrigger = useRef<HTMLButtonElement>(null);
  const walkInTrigger = useRef<HTMLButtonElement>(null);

  const [currentOrderOpen, setCurrentOrderOpen] = useState(false);

  const activeCriteriaCount =
    Number(criteria.status !== "all") +
    Number(criteria.paymentStatus !== "all") +
    Number(criteria.delivery !== null);
  const filtered = Boolean(search || activeCriteriaCount);

  function resetFilters() {
    setSearch("");
    applyCriteria(DEFAULT_ORDER_CRITERIA);
  }

  return (
    <div className="space-y-4 w-full">
      <div className="flex flex-wrap gap-3">
        <Button
          variant="outline"
          ref={draftTrigger}
          onClick={() => setDraftOpen(true)}
          className="min-h-11 rounded-full"
        >
          <Calendar className="h-4 w-4" />
          Créer une réservation
        </Button>
        <Button
          ref={walkInTrigger}
          className="min-h-11 rounded-full"
          onClick={() => setCurrentOrderOpen(true)}
        >
          <Calendar className="h-4 w-4" />
          Créer une commande sur place
        </Button>
      </div>
      <Dialog
        open={draftFilters !== null}
        onOpenChange={(open) => setDraftFilters(open ? criteria : null)}
      >
        <div className="space-y-3 lg:rounded-2xl lg:border lg:bg-card lg:p-4">
          <div className="flex min-w-0 items-center gap-2 lg:gap-3">
            <div className="relative min-w-0 flex-1">
              <Search
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                placeholder="Référence ou client…"
                value={search}
                onChange={handleSearchChange}
                aria-label="Rechercher une commande"
                className="min-h-11 border-herbier-field pl-9"
              />
            </div>
            <div className="hidden min-w-0 lg:block lg:w-96">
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
      <CreateDraftOrderModal
        open={draftOpen}
        triggerRef={draftTrigger}
        onClose={() => setDraftOpen(false)}
      />
      <CreateWalkInOrderModal
        open={currentOrderOpen}
        triggerRef={walkInTrigger}
        onClose={() => setCurrentOrderOpen(false)}
      />

      {/* Table */}
      <div className="rounded-2xl border bg-card overflow-hidden">
        {/* Mobile cards */}
        <div
          key={`mobile-${page}-${isLoading}`}
          className="divide-y lg:hidden animate-fade-in-scale"
        >
          {isLoading &&
            Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="p-4 space-y-2">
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
                className="block space-y-2 p-4 hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <strong>{order.customerName}</strong>
                  <strong className="shrink-0 tabular-nums">{formatPrice(order.finalAmount)}</strong>
                </div>
                <p className="text-sm text-muted-foreground">{order.orderNumber} · {order.customerPhone}</p>
                <p className="text-sm">Livraison ou retrait le {format(new Date(order.deliveryDate), "d MMM yyyy", { locale: fr })}</p>
                <div className="flex flex-wrap gap-2">
                  <OrderStatusBadge status={order.status} size="sm" />
                  <PaymentStatusBadge status={order.paymentStatus} size="sm" />
                </div>
              </Link>
            ))}
        </div>

        {/* Desktop table */}
        <div className="hidden lg:block overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-secondary hover:bg-secondary">
                <TableHead className="text-xs font-semibold uppercase tracking-widest text-on-surface-variant">
                  #
                </TableHead>
                <TableHead className="text-xs font-semibold uppercase tracking-widest text-on-surface-variant">
                  Référence
                </TableHead>
                <TableHead className="text-xs font-semibold uppercase tracking-widest text-on-surface-variant">
                  Client
                </TableHead>
                <TableHead className="text-xs font-semibold uppercase tracking-widest text-on-surface-variant">
                  Contact
                </TableHead>
                <TableHead className="text-xs font-semibold uppercase tracking-widest text-on-surface-variant">
                  Date de création
                </TableHead>
                <TableHead className="text-xs font-semibold uppercase tracking-widest text-on-surface-variant">
                  Date de livraison
                </TableHead>
                <TableHead className="text-xs font-semibold uppercase tracking-widest text-on-surface-variant">
                  Commande
                </TableHead>
                <TableHead className="text-xs font-semibold uppercase tracking-widest text-on-surface-variant">
                  Paiement
                </TableHead>
                <TableHead className="text-xs font-semibold uppercase tracking-widest text-on-surface-variant text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody
              key={`desktop-${page}-${isLoading}`}
              className="animate-fade-in-scale"
            >
              {isLoading &&
                Array.from({ length: 8 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 9 }).map((_, j) => (
                      <TableCell key={j}>
                        <Skeleton className="h-4 w-full" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              {!isLoading &&
                data?.data?.map((order, index) => (
                  <TableRow
                    key={order.id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => router.push(`/orders/${order.id}`)}
                  >
                    <TableCell className="font-medium">{(page - 1) * LIMIT + index + 1}</TableCell>
                    <TableCell className="font-medium">
                      <Link className="inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline" href={`/orders/${order.id}`} onClick={event => event.stopPropagation()}>{order.orderNumber}</Link>
                    </TableCell>
                    <TableCell>
                      <p className="text-sm font-medium">
                        {order.customerName}
                      </p>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      <p className="text-sm font-medium">
                        {order.customerPhone}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {order.customerEmail}
                      </p>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {format(new Date(order.createdAt), "d MMM yyyy", {
                        locale: fr,
                      })}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {format(new Date(order.deliveryDate), "d MMM yyyy", {
                        locale: fr,
                      })}
                    </TableCell>
                    <TableCell>
                      <OrderStatusBadge status={order.status} size="sm" />
                    </TableCell>
                    <TableCell>
                      <PaymentStatusBadge
                        status={order.paymentStatus}
                        size="sm"
                      />
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatPrice(order.finalAmount)}
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </div>
      </div>

      {isError ? (
        <div role="alert" className="rounded-2xl border bg-card p-6 text-center">
          <p>Impossible de charger les commandes.</p>
          <Button variant="outline" className="mt-3 min-h-11 rounded-full" onClick={() => void refetch()}>Réessayer</Button>
        </div>
      ) : !isLoading && data?.data.length === 0 && <EmptyState filtered={filtered} onReset={resetFilters} />}

      {/* Pagination */}
      {data && data.total > LIMIT && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {data.total} commande{data.total > 1 ? "s" : ""} au total
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              aria-label="Page précédente"
              className="min-h-11 min-w-11"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm">
              {page} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="icon"
              aria-label="Page suivante"
              className="min-h-11 min-w-11"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyState({ filtered, onReset }: { filtered: boolean; onReset: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <Inbox className="h-10 w-10 text-muted-foreground mb-3" />
      <p className="text-sm font-medium">{filtered ? "Aucun résultat" : "Aucune commande pour le moment"}</p>
      <p className="text-xs text-muted-foreground mt-1">
        {filtered ? "Aucune commande ne correspond à ces filtres." : "Les commandes enregistrées apparaîtront ici."}
      </p>
      {filtered && <Button variant="outline" className="mt-3 min-h-11 rounded-full" onClick={onReset}>Réinitialiser les filtres</Button>}
    </div>
  );
}
