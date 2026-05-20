"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { ORDER_STATUS_CONFIG } from "@/lib/order-status.config";
import { PAYMENT_STATUS_CONFIG } from "@/lib/payment-status.config";
import { useAllOrders } from "@/queries/orders";
import type { OrderFilters, OrderStatus, PaymentStatus } from "@/types";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Inbox,
  Search,
  SlidersHorizontal
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { CreateDraftOrderModal } from "./CreateDraftOrderModal";
import { CreateWalkInOrderModal } from "./CreateWalkInOrderModal";
import { PaymentStatusBadge } from "./PaymentStatusBadget";
import { OrderStatusBadge } from "./StatusBadge";

type DeliveryDatePreset = "today" | "tomorrow" | "this-week" | "this-weekend";

const DELIVERY_DATE_PRESETS: { id: DeliveryDatePreset; label: string }[] = [
  { id: "today", label: "Aujourd'hui" },
  { id: "tomorrow", label: "Demain" },
  { id: "this-week", label: "Cette semaine" },
  { id: "this-weekend", label: "Ce week-end" },
];

function getDeliveryDateRange(preset: DeliveryDatePreset): {
  from: string;
  to: string;
} {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const fmt = (d: Date) => d.toISOString().split("T")[0];

  switch (preset) {
    case "today":
      return { from: fmt(today), to: fmt(today) };
    case "tomorrow": {
      const t = new Date(today);
      t.setDate(t.getDate() + 1);
      return { from: fmt(t), to: fmt(t) };
    }
    case "this-week": {
      const day = today.getDay();
      const monday = new Date(today);
      monday.setDate(today.getDate() - (day === 0 ? 6 : day - 1));
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      return { from: fmt(monday), to: fmt(sunday) };
    }
    case "this-weekend": {
      const day = today.getDay();
      const saturday = new Date(today);
      if (day === 6) {
        // already Saturday
      } else if (day === 0) {
        saturday.setDate(today.getDate() - 1);
      } else {
        saturday.setDate(today.getDate() + (6 - day));
      }
      const sunday = new Date(saturday);
      sunday.setDate(saturday.getDate() + (day === 0 ? 0 : 1));
      return { from: fmt(saturday), to: fmt(sunday) };
    }
  }
}

const LIMIT = 10;

export function OrdersTable() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "all">("all");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<
    PaymentStatus | "all"
  >("all");
  const [deliveryDatePreset, setDeliveryDatePreset] =
    useState<DeliveryDatePreset | null>(null);
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search, 400);

  const dateRange = deliveryDatePreset
    ? getDeliveryDateRange(deliveryDatePreset)
    : null;

  const filters: OrderFilters = {
    search: debouncedSearch || undefined,
    status: statusFilter === "all" ? undefined : statusFilter,
    paymentStatus:
      paymentStatusFilter === "all" ? undefined : paymentStatusFilter,
    deliveryDateFrom: dateRange?.from,
    deliveryDateTo: dateRange?.to,
    page,
    limit: LIMIT,
  };

  const { data, isLoading, isError } = useAllOrders(filters);
  const totalPages = data ? Math.ceil(data.total / LIMIT) : 1;

  const handleSearchChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setSearch(e.target.value);
      setPage(1);
    },
    [],
  );

  const handleStatusChange = (value: string) => {
    setStatusFilter(value as OrderStatus | "all");
    setPage(1);
  };

  const [draftOpen, setDraftOpen] = useState(false);

  const [currentOrderOpen, setCurrentOrderOpen] = useState(false);

  return (
    <div className="space-y-4 w-full">
      <div>
        <Button
          variant="infoSoft"
          onClick={() => setDraftOpen(true)}
          className="mr-4"
        >
          <Calendar className="h-4 w-4" />
          Créer une réservation
        </Button>
        <Button variant="purpleSoft" onClick={() => setCurrentOrderOpen(true)}>
          <Calendar className="h-4 w-4" />
          Créer une commande sur place
        </Button>
      </div>
      {/* Filters */}
      <div className="space-y-2">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Rechercher par référence ou client..."
              value={search}
              onChange={handleSearchChange}
              className="pl-9"
            />
          </div>
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 shrink-0 text-muted-foreground" />
            <Select value={statusFilter} onValueChange={handleStatusChange}>
              <SelectTrigger className="w-full sm:w-44">
                <SelectValue placeholder="Tous les statuts" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les statuts</SelectItem>
                {(Object.keys(ORDER_STATUS_CONFIG) as OrderStatus[]).map(
                  (status) => (
                    <SelectItem key={status} value={status}>
                      {ORDER_STATUS_CONFIG[status].label}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
            <Select
              value={paymentStatusFilter}
              onValueChange={(v) => {
                setPaymentStatusFilter(v as PaymentStatus | "all");
                setPage(1);
              }}
            >
              <SelectTrigger className="w-full sm:w-44">
                <SelectValue placeholder="Tous les paiements" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les paiements</SelectItem>
                {(Object.keys(PAYMENT_STATUS_CONFIG) as PaymentStatus[]).map(
                  (ps) => (
                    <SelectItem key={ps} value={ps}>
                      {PAYMENT_STATUS_CONFIG[ps].label}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Calendar className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="text-xs text-muted-foreground">Livraison :</span>
          {DELIVERY_DATE_PRESETS.map((preset) => (
            <Button
              key={preset.id}
              variant={deliveryDatePreset === preset.id ? "default" : "outline"}
              size="sm"
              className="h-7 text-xs"
              onClick={() => {
                setDeliveryDatePreset(
                  deliveryDatePreset === preset.id ? null : preset.id,
                );
                setPage(1);
              }}
            >
              {preset.label}
            </Button>
          ))}
        </div>
      </div>
      <CreateDraftOrderModal
        open={draftOpen}
        onClose={() => setDraftOpen(false)}
      />
      <CreateWalkInOrderModal
        open={currentOrderOpen}
        onClose={() => setCurrentOrderOpen(false)}
      />

      {/* Table */}
      <div className="rounded-xl border bg-card overflow-hidden">
        {/* Mobile cards */}
        <div
          key={`mobile-${page}-${isLoading}`}
          className="divide-y sm:hidden animate-fade-in-scale"
        >
          {isLoading &&
            Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="p-4 space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-48" />
                <Skeleton className="h-5 w-20" />
              </div>
            ))}
          {!isLoading && data?.data?.length === 0 && <EmptyState />}
          {!isLoading &&
            data?.data?.map((order) => (
              <div
                key={order.id}
                className="p-4 space-y-2 cursor-pointer hover:bg-muted/50 transition-colors"
                onClick={() => router.push(`/orders/${order.id}`)}
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-sm">
                    #{order.orderNumber}
                  </span>
                  <OrderStatusBadge status={order.status} size="sm" />
                </div>
                <p className="text-sm text-muted-foreground">
                  {order.customerName}
                </p>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    {format(new Date(order.createdAt), "d MMM yyyy", {
                      locale: fr,
                    })}
                  </span>
                  <span className="font-medium text-foreground">
                    {formatPrice(order.totalAmount)}
                  </span>
                </div>
              </div>
            ))}
        </div>

        {/* Desktop table */}
        <div className="hidden sm:block overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50 hover:bg-gray-50">
                <TableHead className="text-xs font-semibold uppercase tracking-widest text-gray-500">
                  #
                </TableHead>
                <TableHead className="text-xs font-semibold uppercase tracking-widest text-gray-500">
                  Référence
                </TableHead>
                <TableHead className="text-xs font-semibold uppercase tracking-widest text-gray-500">
                  Client
                </TableHead>
                <TableHead className="text-xs font-semibold uppercase tracking-widest text-gray-500">
                  Contact
                </TableHead>
                <TableHead className="text-xs font-semibold uppercase tracking-widest text-gray-500">
                  Date de création
                </TableHead>
                <TableHead className="text-xs font-semibold uppercase tracking-widest text-gray-500">
                  Date de livraison
                </TableHead>
                <TableHead className="text-xs font-semibold uppercase tracking-widest text-gray-500">
                  Statut de la commande
                </TableHead>
                <TableHead className="text-xs font-semibold uppercase tracking-widest text-gray-500">
                  Statut de payment
                </TableHead>
                <TableHead className="text-xs font-semibold uppercase tracking-widest text-gray-500 text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody
              key={`desktop-${page}-${isLoading}`}
              className="animate-fade-in-scale"
            >
              {isLoading &&
                Array.from({ length: 8 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 7 }).map((_, j) => (
                      <TableCell key={j}>
                        <Skeleton className="h-4 w-full" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              {!isLoading && data?.data?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9}>
                    <EmptyState />
                  </TableCell>
                </TableRow>
              )}
              {isError && (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="text-center text-sm text-destructive py-8"
                  >
                    Erreur lors du chargement des commandes.
                  </TableCell>
                </TableRow>
              )}
              {!isLoading &&
                data?.data?.map((order, index) => (
                  <TableRow
                    key={order.id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => router.push(`/orders/${order.id}`)}
                  >
                    <TableCell className="font-medium">{index + 1}</TableCell>
                    <TableCell className="font-medium">
                      #{order.orderNumber}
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
                      {formatPrice(order.totalAmount)}
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </div>
      </div>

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

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <Inbox className="h-10 w-10 text-muted-foreground mb-3" />
      <p className="text-sm font-medium">Aucune commande trouvée</p>
      <p className="text-xs text-muted-foreground mt-1">
        Modifiez vos filtres pour voir plus de résultats.
      </p>
    </div>
  );
}
