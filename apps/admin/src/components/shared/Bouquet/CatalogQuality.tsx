"use client";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCatalogQuality } from "@/queries/bouquets";
import { BOUQUET_CHECK_LABELS, type BouquetCheck, type CatalogQuality as Counts } from "@/types/bouquet";
import { ArrowRight, Check, CircleAlert, Info, Lightbulb, TriangleAlert, type LucideIcon } from "lucide-react";
import Link from "next/link";

const GROUPS: {
  title: string;
  icon: LucideIcon;
  tone: string;
  count: string;
  checks: BouquetCheck[];
}[] = [
  { title: "À corriger", icon: CircleAlert, tone: "text-destructive", count: "bg-mauve-soft text-mauve-ink", checks: ["photo"] },
  { title: "Recommandations", icon: Lightbulb, tone: "text-warning-ink", count: "bg-warning-soft text-warning-ink", checks: ["description", "outOfStock"] },
  { title: "Pour information", icon: Info, tone: "text-muted-foreground", count: "bg-muted text-muted-foreground", checks: ["onRequest"] },
];

function Row({ check, value, className }: { check: BouquetCheck; value: number; className: string }) {
  const label = BOUQUET_CHECK_LABELS[check];
  const content = (
    <>
      <span className="min-w-0 flex-1">{label}</span>
      {value > 0 ? (
        <>
          <span className={`grid min-w-7 place-items-center rounded-full px-2 py-0.5 text-sm font-semibold tabular-nums ${className}`}>{value}</span>
          <ArrowRight aria-hidden className="size-4 shrink-0" />
        </>
      ) : (
        <>
          <Check aria-hidden className="size-4 shrink-0 text-success-ink" />
          <span className="sr-only">Rien à signaler</span>
        </>
      )}
    </>
  );
  const box = "flex min-h-11 items-center gap-2 text-sm lg:rounded-xl lg:border lg:px-3";
  return value > 0 ? (
    <Link
      href={`/bouquets?check=${check}`}
      aria-label={`${label} : ${value} bouquet${value > 1 ? "s" : ""}`}
      className={`${box} hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}
    >
      {content}
    </Link>
  ) : (
    <p className={box}>{content}</p>
  );
}

function Groups({ counts }: { counts: Counts }) {
  // Le prix sur demande est un choix, pas un défaut : il reste une simple information
  const inOrder = !counts.photo && !counts.description && !counts.outOfStock;
  return (
    <div className="mt-2 grid gap-2 lg:flex lg:flex-wrap lg:items-end lg:gap-4">
      {inOrder && (
        <p className="flex min-h-11 items-center gap-2 text-sm font-medium text-success-ink lg:flex-1">
          <Check aria-hidden className="size-4" /> Tout est en ordre
        </p>
      )}
      {GROUPS.slice(inOrder ? 2 : 0).map(({ title, icon: Icon, tone, count, checks }) => (
        <div key={title} className="min-w-0" style={{ flex: checks.length }}>
          <h3 className={`flex items-center gap-1.5 text-sm font-medium ${tone}`}>
            <Icon aria-hidden className="size-4" /> {title}
          </h3>
          <ul className="divide-y lg:mt-1 lg:flex lg:gap-2 lg:divide-y-0">
            {checks.map((check) => (
              <li key={check} className="lg:min-w-0 lg:flex-1">
                <Row check={check} value={counts[check]} className={count} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function CatalogQuality() {
  const query = useCatalogQuality();
  return (
    <section aria-labelledby="catalog-quality" className="min-w-0 rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 id="catalog-quality" className="font-heading text-xl text-primary">Qualité du catalogue</h2>
        <p className="text-sm text-muted-foreground">Sans les bouquets retirés</p>
      </div>
      {query.isPending ? (
        <div role="status" aria-label="Vérification du catalogue" className="mt-3 grid gap-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((key) => <Skeleton key={key} className="h-11 rounded-xl" />)}
        </div>
      ) : query.isError ? (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <p role="alert" className="flex items-center gap-1.5 text-sm font-medium text-destructive">
            <TriangleAlert aria-hidden className="size-4" /> Impossible de vérifier le catalogue
          </p>
          <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => void query.refetch()}>
            Réessayer
          </Button>
        </div>
      ) : (
        <Groups counts={query.data} />
      )}
    </section>
  );
}
