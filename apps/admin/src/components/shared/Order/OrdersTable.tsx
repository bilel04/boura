"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Eye,
  Inbox,
  Plus,
  Search,
  SlidersHorizontal,
} from "lucide-react";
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
import { useAllOrders } from "@/queries/orders";
import { OrderStatusBadge } from "./StatusBadge";
import type { OrderFilters, OrderStatus } from "@/types";
import { CreateDraftOrderModal } from "./CreateDraftOrderModal";
import { CreateWalkInOrderModal } from "./CreateWalkInOrderModal";

const LIMIT = 10;

export function OrdersTable() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "all">("all");
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search, 400);

  const filters: OrderFilters = {
    search: debouncedSearch || undefined,
    status: statusFilter === "all" ? undefined : statusFilter,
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
    <div className="space-y-4">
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
      {/* Filters + bouton nouvelle commande */}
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
        </div>
        <CreateDraftOrderModal
          open={draftOpen}
          onClose={() => setDraftOpen(false)}
        />
        <CreateWalkInOrderModal
          open={currentOrderOpen}
          onClose={() => setCurrentOrderOpen(false)}
        />
      </div>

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
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>Référence</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="w-16" />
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
                  <TableCell colSpan={7}>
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
                    <TableCell>
                      <OrderStatusBadge status={order.status} size="sm" />
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatPrice(order.totalAmount)}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={(e) => {
                          e.stopPropagation();
                          router.push(`/orders/${order.id}`);
                        }}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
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
