import {
  MenuOption,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { ListFilter, Store } from "lucide-react";
import { ORDER_STATUS_CONFIG } from "@/lib/order-status.config";
import { PAYMENT_STATUS_CONFIG } from "@/lib/payment-status.config";
import {
  type DeliveryDatePreset,
  type OrderCriteria,
} from "@/lib/order-list";
import type { OrderStatus, PaymentStatus } from "@/types";
import { SHOP_LABELS, SHOP_TONES, SHOPS } from "../ShopSelect";
import { useId } from "react";
import { chipClass } from "../Segmented";

export const DELIVERY_DATES: { id: DeliveryDatePreset | null; label: string }[] = [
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
            <SelectItem value="all">
              <MenuOption
                tone="neutral"
                icon={ListFilter}
                label="Tous les statuts"
              />
            </SelectItem>
            {(Object.keys(ORDER_STATUS_CONFIG) as OrderStatus[]).map(
              (status) => (
                <SelectItem
                  key={status}
                  value={status}
                >
                  <MenuOption {...ORDER_STATUS_CONFIG[status]} />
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
            <SelectItem value="all">
              <MenuOption
                tone="neutral"
                icon={ListFilter}
                label="Tous les paiements"
              />
            </SelectItem>
            {(Object.keys(PAYMENT_STATUS_CONFIG) as PaymentStatus[]).map(
              (status) => (
                <SelectItem
                  key={status}
                  value={status}
                >
                  <MenuOption {...PAYMENT_STATUS_CONFIG[status]} />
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
            <SelectItem value="all">
              <MenuOption
                tone="neutral"
                icon={ListFilter}
                label="Tous les magasins"
              />
            </SelectItem>
            {SHOPS.map((shop) => (
              <SelectItem key={shop} value={shop}>
                <MenuOption
                  tone={SHOP_TONES[shop]}
                  icon={Store}
                  label={SHOP_LABELS[shop]}
                />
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
  const groupClass = cn(
    "space-y-2",
    compact && "flex flex-wrap items-center gap-x-3 gap-y-2 space-y-0",
  );
  // Largeur commune pour aligner les boutons des deux lignes.
  const titleClass = cn("text-sm font-medium", compact && "w-36");
  return (
    <div className="space-y-3">
      <div role="group" aria-labelledby={`${id}-date`} className={groupClass}>
        <p id={`${id}-date`} className={titleClass}>
          Date de livraison
        </p>
        <div className="flex flex-wrap gap-2">
          {DELIVERY_DATES.map(({ id, label }) => (
            <button
              key={id ?? "all"}
              type="button"
              aria-pressed={criteria.delivery === id}
              className={cn(chipClass, "cursor-pointer")}
              onClick={() =>
                onChange({
                  ...criteria,
                  delivery: compact && criteria.delivery === id ? null : id,
                })
              }
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div role="group" aria-labelledby={`${id}-todo`} className={groupClass}>
        <p id={`${id}-todo`} className={titleClass}>
          À traiter
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={criteria.refundPending}
            className={cn(chipClass, "cursor-pointer")}
            onClick={() =>
              onChange({ ...criteria, refundPending: !criteria.refundPending })
            }
          >
            À rembourser
          </button>
          <button
            type="button"
            aria-pressed={criteria.toDeliver}
            className={cn(chipClass, "cursor-pointer")}
            onClick={() =>
              onChange({ ...criteria, toDeliver: !criteria.toDeliver })
            }
          >
            À livrer
          </button>
        </div>
      </div>
    </div>
  );
}
