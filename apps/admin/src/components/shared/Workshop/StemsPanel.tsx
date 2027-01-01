import { Check, ChevronDown, TriangleAlert } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { WorkshopDay } from "@/types";

/** « Il manque 18 × Rose rouge » ; rien quand le stock suffit. */
export function shortageLabel(stems: WorkshopDay["stems"]) {
  const short = stems.filter((stem) => stem.missing);
  if (!short.length) return null;
  return short.length === 1 ? `Il manque ${short[0].missing} × ${short[0].name}` : `Il manque des tiges : ${short.length} fleurs`;
}

/** Les tiges à sortir ; ouvert d'office quand il en manque. */
export function StemsPanel({ stems }: { readonly stems: WorkshopDay["stems"] }) {
  // Tant que personne n'a touché, le panneau suit le stock
  const [chosen, setChosen] = useState<boolean>();
  const shortage = shortageLabel(stems);
  const open = chosen ?? !!shortage;
  return (
    <section aria-labelledby="stems" className="rounded-2xl border bg-card px-4 py-2">
      <h2>
        <button type="button" aria-expanded={open} onClick={() => setChosen(!open)}
          className="flex min-h-11 w-full cursor-pointer flex-wrap items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-ring">
          <span id="stems" className="font-heading text-lg text-primary">Tiges du jour</span>
          {shortage
            ? <Badge tone="red" icon={TriangleAlert} size="sm">{shortage}</Badge>
            : <Badge tone="teal" icon={Check} size="sm">Stock suffisant</Badge>}
          <ChevronDown aria-hidden className={cn("ml-auto size-5 text-primary", open && "rotate-180")} />
        </button>
      </h2>
      {open && (
        <div className="pb-2">
          <p className="mb-2 text-xs text-muted-foreground">Le stock est celui des deux boutiques.</p>
          <ul className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
            {stems.map((stem) => (
              <li key={stem.productId}
                className={cn("rounded-xl border px-3 py-2", stem.missing && "border-destructive bg-error-container text-on-error-container")}>
                <span className="block">{stem.name}{stem.missing > 0 && ` · il en manque ${stem.missing}`}</span>
                <span className="block"><strong>{stem.needed} à sortir</strong> · {stem.inStock} en stock</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
