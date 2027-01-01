import { formatDayMonth, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Order } from "@/types";

interface Line {
  readonly bouquetId?: string | null;
  readonly bouquetName: string;
  readonly quantity: number;
  readonly unitPrice: number;
}

const byArticle = (lines: readonly Line[]) => {
  const map = new Map<string, Line>();
  for (const line of lines) {
    const key = line.bouquetId ?? line.bouquetName;
    const seen = map.get(key);
    map.set(key, seen ? { ...line, quantity: seen.quantity + line.quantity } : line);
  }
  return map;
};

/** Ce qui a changé depuis la réservation. Sans article au devis, rien à comparer. */
export function QuoteGap({ quote, items, totalCents }: {
  readonly quote: Order;
  readonly items: readonly Line[];
  readonly totalCents: number;
}) {
  if (!quote.items?.length) return null;
  const before = byArticle(quote.items);
  const after = byArticle(items);
  const rows = [...new Set([...before.keys(), ...after.keys()])].map((key) => {
    const old = before.get(key);
    const now = after.get(key);
    return {
      key,
      name: (now ?? old)!.bouquetName,
      old: old ? `× ${old.quantity}` : "—",
      now: now ? `× ${now.quantity}` : "retiré",
      changed: old?.quantity !== now?.quantity || old?.unitPrice !== now?.unitPrice,
    };
  });
  const changes = rows.filter((row) => row.changed).length;
  const gap = totalCents - Math.round(quote.finalAmount * 100);
  const date = quote.deliveryDate ? formatDayMonth(quote.deliveryDate) : "à préciser";

  return (
    <section aria-label="Écart avec le devis" className="min-w-0 rounded-xl border bg-card p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-heading text-lg text-primary">Écart avec le devis</h3>
        <p className="text-xs font-semibold text-warning-ink">
          {changes === 0 ? "Aucun changement" : `${changes} changement${changes > 1 ? "s" : ""}`}
        </p>
      </div>
      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="text-xs text-muted-foreground">
            <th className="w-full"><span className="sr-only">Élément</span></th>
            <th className="pl-2 text-right font-normal">Devis</th>
            <th className="pl-2 text-right font-normal">Maintenant</th>
          </tr>
        </thead>
        <tbody>
          <Row name={quote.deliveryType === "MAGASIN" ? "Retrait" : "Livraison"} old={date} now={date} />
          {rows.map((row) => <Row key={row.key} name={row.name} old={row.old} now={row.now} changed={row.changed} />)}
          <Row name="Total" old={formatPrice(quote.finalAmount)} now={formatPrice(totalCents / 100)} changed={gap !== 0}
            note={gap === 0 ? undefined : `${gap > 0 ? "+" : "−"}${formatPrice(Math.abs(gap) / 100)}`} />
        </tbody>
      </table>
    </section>
  );
}

function Row({ name, old, now, changed, note }: {
  readonly name: string;
  readonly old: string;
  readonly now: string;
  readonly changed?: boolean;
  readonly note?: string;
}) {
  return (
    <tr className={cn("border-t align-top", changed && "bg-warning-soft")}>
      <th scope="row" className="py-1.5 pr-1 text-left font-medium break-words">{name}</th>
      <td className="py-1.5 pl-2 text-right whitespace-nowrap text-muted-foreground">{old}</td>
      <td className="py-1.5 pl-2 text-right font-semibold whitespace-nowrap">
        {now}
        {changed && <span className="block text-xs text-warning-ink">{note ?? "Modifié"}</span>}
      </td>
    </tr>
  );
}
