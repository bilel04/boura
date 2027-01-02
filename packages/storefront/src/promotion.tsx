import { formatPrice } from "./format";

interface PromotionBadgesProps {
  isFeatured?: boolean;
  isNew?: boolean;
  // Étiquette libre réglée dans l'admin (« Vase offert »)
  badge?: string;
  // Livrable le jour même, tel que l'API l'annonce
  deliverableToday?: boolean;
  className?: string;
  /** La commande en ligne est ouverte. */
  ordering?: boolean;
}

/** Pastilles posées sur la photo : coup de cœur, nouveau, étiquette libre, livrable aujourd'hui. */
export function PromotionBadges({
  isFeatured = false,
  isNew = false,
  badge,
  deliverableToday = false,
  className = "",
  ordering = false,
}: PromotionBadgesProps) {
  if (!isFeatured && !isNew && !badge && !deliverableToday) return null;

  return (
    <div className={`flex flex-col items-start gap-1.5 ${className}`}>
      {isFeatured && (
        <span className="rounded-full bg-gold-light px-2.5 py-1 text-xs font-semibold text-foreground">
          Coup de cœur
        </span>
      )}
      {isNew && (
        <span className="rounded-full bg-brand px-2.5 py-1 text-xs font-semibold text-white">
          Nouveau
        </span>
      )}
      {deliverableToday && (
        <span className="rounded-full bg-brand-dark px-2.5 py-1 text-xs font-semibold text-white">
          {ordering ? "Livrable aujourd'hui" : "Aujourd'hui à confirmer"}
        </span>
      )}
      {badge && (
        <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-semibold text-brand-dark shadow-sm">
          {badge}
        </span>
      )}
    </div>
  );
}

interface PriceBlockProps {
  price: number;
  // Prix d'origine, déjà vérifié supérieur à `price`
  compareAtPrice?: number;
  // « card » sous une carte, « detail » en tête de fiche
  size?: "card" | "detail";
  className?: string;
  ordering?: boolean;
}

/** Prix affiché, avec prix d'origine barré et montant de la réduction. */
export function PriceBlock({
  price,
  compareAtPrice,
  size = "card",
  className = "",
  ordering = false,
}: PriceBlockProps) {
  const detail = size === "detail";
  const priceClass = detail
    ? `text-3xl font-bold ${ordering ? "text-gold" : "text-foreground"}`
    : "font-semibold text-brand-dark";

  if (!price || compareAtPrice === undefined) {
    return (
      <div className={`whitespace-nowrap ${priceClass} ${className}`}>
        {price ? formatPrice(price) : ordering ? "Prix indisponible" : "Prix sur demande"}
      </div>
    );
  }

  return (
    <div className={`flex flex-wrap items-center gap-x-2 gap-y-1 ${className}`}>
      <span className={`whitespace-nowrap ${priceClass}`}>{formatPrice(price)}</span>
      <s className={`whitespace-nowrap text-subtle ${detail ? "text-lg" : "text-sm"}`}>
        <span className="sr-only">Prix d&apos;origine </span>
        {formatPrice(compareAtPrice)}
      </s>
      <span
        className={`rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${
          ordering ? "bg-danger/10 text-danger" : "bg-rose/10 text-rose"
        }`}
      >
        −{formatPrice(compareAtPrice - price)}
      </span>
    </div>
  );
}
