import { formatHour } from "@/lib/format";
import type { WorkshopOrder } from "@/types";

export const shopDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis" });
export const shopTime = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Tunis", hour: "2-digit", minute: "2-digit" });

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** « 12 min », « 1 h », « 1 h 48 », « 2 jours ». */
function duration(total: number) {
  if (total >= 1440) {
    const days = Math.floor(total / 1440);
    return `${days} jour${days > 1 ? "s" : ""}`;
  }
  const rest = total % 60;
  if (total < 60) return `${rest} min`;
  return `${Math.floor(total / 60)} h${rest ? ` ${String(rest).padStart(2, "0")}` : ""}`;
}

/** L'échéance d'une commande : en retard, dans l'heure, ou plus tard. */
export function deadline(order: Pick<WorkshopOrder, "status" | "date" | "slotStart">, now: Date) {
  const pending = order.status !== "READY" && order.status !== "CANCELLED";
  const today = shopDay.format(now);
  const time = shopTime.format(now);
  const slot = order.slotStart;
  const hour = slot ? formatHour(slot) : null;
  const late = pending && (order.date < today || (order.date === today && !!slot && slot < time));
  if (late) {
    const days = Math.round((Date.parse(today) - Date.parse(order.date)) / 86_400_000);
    const total = days * 1440 + (slot ? minutes(time) - minutes(slot) : 0);
    return { late, soon: false, left: `Retard de ${duration(total)}`, label: hour ? `En retard · avant ${hour}` : "En retard" };
  }
  const left = pending && order.date === today && slot ? minutes(slot) - minutes(time) : null;
  const soon = left !== null && left <= 60;
  return {
    late,
    soon,
    left: soon ? `Reste ${duration(left)}` : null,
    label: soon ? `Dans l’heure · avant ${hour}` : hour ? `Avant ${hour}` : "Dans la journée",
  };
}

/** Les commandes en retard ou dans l'heure, de la plus en retard à la plus proche. */
export function urgentOrders<T extends Pick<WorkshopOrder, "status" | "date" | "slotStart">>(orders: readonly T[], now: Date) {
  const key = (order: T) => `${order.date} ${order.slotStart ?? "99"}`;
  return orders
    .filter((order) => {
      const due = deadline(order, now);
      return due.late || due.soon;
    })
    .sort((a, b) => key(a).localeCompare(key(b)));
}
