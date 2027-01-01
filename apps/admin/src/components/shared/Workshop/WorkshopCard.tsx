import { Check, Clock, Printer, Scissors, Store, TriangleAlert, Truck, Undo2, X } from "lucide-react";
import type { ReactNode } from "react";

import { Notice } from "@/components/shared/Notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { deadline } from "@/lib/workshop-deadline";
import type { WorkshopOrder } from "@/types";
import { reference, type PrintJob } from "./PrintArea";

const printClass =
  "flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2 font-semibold text-primary-hover hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring";

export function WorkshopCard({ order, date, now, urgent = false, onPrint, children }: {
  readonly order: WorkshopOrder;
  /** Le jour affiché : une commande plus ancienne le dit. */
  readonly date: string;
  readonly now: Date;
  /** Vue des urgences : le temps restant et la colonne en grand. */
  readonly urgent?: boolean;
  /** Absent : rien à imprimer (annulée, ou mode concentré). */
  readonly onPrint?: (kind: PrintJob["kind"]) => void;
  /** Les gestes, en bas de la carte. */
  readonly children: ReactNode;
}) {
  const cancelled = order.status === "CANCELLED";
  const due = deadline(order, now);
  const ModeIcon = order.deliveryType === "MAGASIN" ? Store : Truck;
  return (
    <article
      aria-label={`Commande ${reference(order)}`}
      data-order={order.id}
      tabIndex={-1}
      // Nommée, la carte glisse d’une colonne à l’autre. Annulée, elle est rendue deux fois.
      style={cancelled ? undefined : { viewTransitionName: `order-${order.id}` }}
      className={cn(
        "space-y-2 rounded-2xl border bg-card p-4 text-sm",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        due.late && "border-2 border-destructive",
        due.soon && "border-2 border-warning",
        cancelled && "border-destructive bg-rose-soft",
      )}
    >
      {cancelled && (
        <p className="flex items-center gap-2 text-base font-bold text-destructive">
          <X aria-hidden className="size-4 shrink-0" />
          Annulée : ne pas préparer
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge tone={due.late ? "red" : due.soon ? "ochre" : "mauve"} icon={due.late ? TriangleAlert : Clock} size="sm">{due.label}</Badge>
        <h3 className="text-muted-foreground tabular-nums">n° {reference(order)}</h3>
      </div>
      {urgent && due.left && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="font-heading text-2xl font-semibold text-primary">{due.left}</p>
          <Badge tone="mauve" icon={order.status === "PREPARING" ? Scissors : Clock} size="sm">
            {order.status === "PREPARING" ? "En cours" : "À préparer"}
          </Badge>
        </div>
      )}
      <p className="flex items-center gap-2 font-semibold text-mauve">
        <ModeIcon aria-hidden className="size-4 shrink-0" />
        <span>
          {order.deliveryType === "MAGASIN" ? "Retrait" : `Livraison${order.deliveryZone ? ` · ${order.deliveryZone}` : ""}`}
          {order.date !== date && ` · du ${order.date.split("-").reverse().join("/")}`}
        </span>
      </p>
      {order.lines.map((line, index) => (
        <div key={index}>
          <p className="text-base font-semibold">{line.name} × {line.quantity}</p>
          {line.composition.length > 0 && (
            <p>
              {line.quantity > 1 && "Par bouquet : "}
              {line.composition.map((stem) => `${stem.quantity} ${stem.name}`).join(" · ")}
            </p>
          )}
        </div>
      ))}
      {order.workshopNote && !cancelled && <Notice tone="ochre">{order.workshopNote}</Notice>}
      {order.cardMessage && (
        <blockquote className="rounded-xl bg-rose-soft p-3">
          <span className="block font-semibold text-mauve">
            {order.recipientName ? `Carte pour ${order.recipientName}` : "Carte"}
          </span>
          <span className="block font-heading text-base break-words whitespace-pre-wrap italic">{order.cardMessage}</span>
          {order.signature
            ? <span className="block text-muted-foreground">De la part de {order.signature}</span>
            : <span className="block font-semibold text-destructive">Ne pas signer</span>}
        </blockquote>
      )}
      {onPrint && (
        <div className="flex flex-wrap gap-x-4">
          {order.cardMessage && (
            <button type="button" aria-label="Imprimer la carte" className={printClass} onClick={() => onPrint("card")}>
              <Printer aria-hidden className="size-4" />
              Carte
            </button>
          )}
          <button type="button" aria-label="Imprimer la fiche" className={printClass} onClick={() => onPrint("sheet")}>
            <Printer aria-hidden className="size-4" />
            Fiche
          </button>
        </div>
      )}
      {children}
    </article>
  );
}

/** « Commencer », « Prêt » et le retour en arrière, selon la colonne. */
export function WorkshopActions({ status, number, disabled, onStep }: {
  readonly status: WorkshopOrder["status"];
  /** Dit au lecteur d'écran de quelle commande il s'agit. */
  readonly number: string;
  readonly disabled: boolean;
  readonly onStep: (offset: 1 | -1) => void;
}) {
  return (
    <div className="flex gap-2 pt-1">
      {status === "CONFIRMED" && (
        <Button type="button" size="lg" className="flex-1" aria-label={`Commencer la n° ${number}`} disabled={disabled} onClick={() => onStep(1)}>Commencer</Button>
      )}
      {status === "PREPARING" && (
        <>
          <Button type="button" variant="outline" size="icon-lg" className="rounded-full" aria-label={`Remettre à préparer la n° ${number}`}
            disabled={disabled} onClick={() => onStep(-1)}>
            <Undo2 aria-hidden />
          </Button>
          <Button type="button" size="lg" className="flex-1" aria-label={`Marquer prête la n° ${number}`} disabled={disabled} onClick={() => onStep(1)}>
            <Check aria-hidden />
            Prêt
          </Button>
        </>
      )}
      {status === "READY" && (
        <Button type="button" variant="outline" size="lg" className="flex-1" aria-label={`Remettre en cours la n° ${number}`} disabled={disabled} onClick={() => onStep(-1)}>
          <Undo2 aria-hidden />
          Remettre en cours
        </Button>
      )}
    </div>
  );
}
