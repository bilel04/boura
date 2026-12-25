import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { ORDER_STATUS_CONFIG } from "@/lib/order-status.config";
import { PAYMENT_STATUS_CONFIG } from "@/lib/payment-status.config";
import type { OrderStatus, PaymentStatus, Shop } from "@/types";
import { SHOP_LABELS, SHOPS } from "../ShopSelect";
import { useId } from "react";

type DeliveryDatePreset = "today" | "tomorrow" | "this-week" | "this-weekend";

export interface OrderCriteria {
  status: OrderStatus | "all";
  paymentStatus: PaymentStatus | "all";
  delivery: DeliveryDatePreset | null;
  refundPending: boolean;
  shop: Shop | "all";
}

export const DEFAULT_ORDER_CRITERIA: OrderCriteria = {
  status: "all",
  paymentStatus: "all",
  delivery: null,
  refundPending: false,
  shop: "all",
};

const dates: { id: DeliveryDatePreset | null; label: string }[] = [
  { id: null, label: "Toutes" },
  { id: "today", label: "Aujourd’hui" },
  { id: "tomorrow", label: "Demain" },
  { id: "this-week", label: "Cette semaine" },
  { id: "this-weekend", label: "Ce week-end" },
];

const shopCalendar = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Tunis",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export function getDeliveryDateRange(preset: DeliveryDatePreset) {
  const [day, month, year] = shopCalendar
    .format(new Date())
    .split("/")
    .map(Number);
  const today = new Date(Date.UTC(year, month - 1, day));
  const weekday = today.getUTCDay();
  const monday = -((weekday + 6) % 7);
  const saturday = weekday === 0 ? -1 : 6 - weekday;
  const offsets: Record<DeliveryDatePreset, [number, number]> = {
    today: [0, 0],
    tomorrow: [1, 1],
    "this-week": [monday, monday + 6],
    "this-weekend": [saturday, saturday + 1],
  };
  const [from, to] = offsets[preset];

  function dateAt(offset: number) {
    const date = new Date(today);
    date.setUTCDate(day + offset);
    return date.toISOString().slice(0, 10);
  }

  return { from: dateAt(from), to: dateAt(to) };
}

interface FilterFieldProps {
  criteria: OrderCriteria;
  onChange: (criteria: OrderCriteria) => void;
  compact?: boolean;
}

export function OrderStatusFields({
  criteria,
  onChange,
  compact,
}: FilterFieldProps) {
  const id = useId();
  return (
    <div className={cn("grid gap-3", compact && "grid-cols-3")}>
      <div className="space-y-1">
        <label
          htmlFor={`${id}-status`}
          className={cn("text-sm font-medium", compact && "sr-only")}
        >
          Statut de commande
        </label>
        <Select
          value={criteria.status}
          onValueChange={(value) =>
            onChange({ ...criteria, status: value as OrderCriteria["status"] })
          }
        >
          <SelectTrigger
            id={`${id}-status`}
            aria-label="Statut de commande"
            className="min-h-11 w-full border-herbier-field"
          >
            <SelectValue />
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
      <div className="space-y-1">
        <label
          htmlFor={`${id}-payment`}
          className={cn("text-sm font-medium", compact && "sr-only")}
        >
          Statut de paiement
        </label>
        <Select
          value={criteria.paymentStatus}
          onValueChange={(value) =>
            onChange({
              ...criteria,
              paymentStatus: value as OrderCriteria["paymentStatus"],
            })
          }
        >
          <SelectTrigger
            id={`${id}-payment`}
            aria-label="Statut de paiement"
            className="min-h-11 w-full border-herbier-field"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les paiements</SelectItem>
            {(Object.keys(PAYMENT_STATUS_CONFIG) as PaymentStatus[]).map(
              (status) => (
                <SelectItem key={status} value={status}>
                  {PAYMENT_STATUS_CONFIG[status].label}
                </SelectItem>
              ),
            )}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <label
          htmlFor={`${id}-shop`}
          className={cn("text-sm font-medium", compact && "sr-only")}
        >
          Magasin
        </label>
        <Select
          value={criteria.shop}
          onValueChange={(value) =>
            onChange({ ...criteria, shop: value as OrderCriteria["shop"] })
          }
        >
          <SelectTrigger
            id={`${id}-shop`}
            aria-label="Magasin"
            className="min-h-11 w-full border-herbier-field"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les magasins</SelectItem>
            {SHOPS.map((shop) => (
              <SelectItem key={shop} value={shop}>
                {SHOP_LABELS[shop]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

export function OrderDeliveryFields({
  criteria,
  onChange,
  compact,
}: FilterFieldProps) {
  const id = useId();
  return (
    <div
      role="group"
      aria-labelledby={id}
      className={cn(
        "space-y-2",
        compact && "flex flex-wrap items-center gap-x-3 gap-y-2 space-y-0",
      )}
    >
      <p id={id} className="text-sm font-medium">
        Date de livraison
      </p>
      <div className="flex flex-wrap gap-2">
        {dates.map(({ id, label }) => (
          <Button
            key={id ?? "all"}
            type="button"
            variant={criteria.delivery === id ? "default" : "outline"}
            aria-pressed={criteria.delivery === id}
            className="min-h-11 rounded-full"
            onClick={() =>
              onChange({
                ...criteria,
                delivery: compact && criteria.delivery === id ? null : id,
              })
            }
          >
            {label}
          </Button>
        ))}
        <Button
          type="button"
          variant={criteria.refundPending ? "default" : "outline"}
          aria-pressed={criteria.refundPending}
          className="min-h-11 rounded-full"
          onClick={() =>
            onChange({ ...criteria, refundPending: !criteria.refundPending })
          }
        >
          À rembourser
        </Button>
      </div>
    </div>
  );
}
