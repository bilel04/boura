import { totalOf, type Fee } from "@/lib/checkout/price";
import { formatPrice } from "@/lib/format";
import { CircleCheck, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

/** Ce que le montant affiché comprend, ou non. */
export function totalNote(fee: Fee, total: number | null) {
  if (total === null) return "Hors livraison";
  if (fee.kind === "pickup") return "Retrait sans frais";
  return fee.kind === "zone" && fee.price === 0 ? "Livraison gratuite" : "Livraison comprise";
}

const Row = ({ label, children }: { readonly label: ReactNode; readonly children: ReactNode }) => (
  <div className="flex flex-wrap justify-between gap-x-4">
    <dt className="text-muted-foreground">{label}</dt>
    <dd className="ml-auto font-semibold">{children}</dd>
  </div>
);

const Amount = ({ value }: { readonly value: number }) => <span className="whitespace-nowrap">{formatPrice(value)}</span>;

const Free = ({ children }: { readonly children: ReactNode }) => (
  <span className="inline-flex items-center gap-1.5 text-brand-dark">
    <CircleCheck aria-hidden className="size-4" />{children}
  </span>
);

/**
 * Le même récapitulatif au panier, à la vérification et au suivi : un « Total »
 * n'est annoncé qu'une fois les frais connus.
 */
export function OrderTotals({ subtotal, fee, total = totalOf(subtotal, fee) }: {
  readonly subtotal: number;
  readonly fee: Fee;
  /** Le montant que la commande enregistrée demande, s'il est déjà connu. */
  readonly total?: number | null;
}) {
  const known = total !== null;
  const note = totalNote(fee, total);

  return (
    <dl className="space-y-2">
      {known && <Row label="Sous-total"><Amount value={subtotal} /></Row>}
      {fee.kind === "pickup" ? <Row label="Retrait en boutique"><Free>Sans frais</Free></Row>
        : fee.kind === "zone" ? (
          <Row label={`Livraison à ${fee.zone}`}>{fee.price === 0 ? <Free>Gratuite</Free> : <Amount value={fee.price} />}</Row>
        ) : (
          <Row label="Livraison">
            {fee.kind === "unavailable"
              ? <span className="inline-flex items-center gap-1.5 text-amber-800"><TriangleAlert aria-hidden className="size-4" />Tarif indisponible</span>
              : "Calculée selon la zone"}
          </Row>
        )}
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-t border-current pt-3">
        <dt className="text-lg font-bold">
          {known ? "Total" : "Sous-total"}
          <span className="block text-sm font-normal text-muted-foreground">{note}</span>
        </dt>
        <dd className="ml-auto text-2xl font-bold text-brand-dark"><Amount value={total ?? subtotal} /></dd>
      </div>
    </dl>
  );
}
