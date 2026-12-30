import type { Availability } from "@/lib/whatsapp-message";
import { cn } from "@/lib/utils";
import { Ban, CalendarDays, Check, Clock, Info } from "lucide-react";

const STATES = {
  available: { icon: Check, label: "Disponible", detail: "Le jour se fixe avec la boutique." },
  today: {
    icon: Clock,
    label: "Livrable aujourd'hui, à confirmer avec l'atelier",
    detail: "Dépend des fleurs et des tournées du jour.",
  },
  on_order: { icon: CalendarDays, label: "Sur commande", detail: "Le délai se fixe avec l'atelier." },
  out_of_stock: {
    icon: Ban,
    label: "En rupture",
    detail: "La boutique peut vous proposer un bouquet proche.",
  },
  no_price: {
    icon: Info,
    label: "Prix selon la composition",
    detail: "La boutique vous donne le prix et la disponibilité.",
  },
} as const;

export function AvailabilityNote({ availability }: { availability: Availability }) {
  const { icon: Icon, label, detail } = STATES[availability];
  return (
    <div className="flex items-start gap-3">
      <Icon
        aria-hidden
        className={cn("mt-0.5 size-5 shrink-0", availability === "out_of_stock" ? "text-rose" : "text-brand-dark")}
      />
      <p>
        <span className={cn("block font-semibold", availability === "out_of_stock" && "text-rose")}>{label}</span>
        <span className="text-muted-foreground">{detail}</span>
      </p>
    </div>
  );
}
