import { ORDERING_ENABLED } from "@/lib/features";
import {
  AddToCartButton,
  type PurchasableBouquet,
  type PurchaseVariant,
} from "./add-to-cart-button";
import { OrderingSoonNotice } from "./ordering-soon-notice";

interface PurchaseActionProps {
  bouquet: PurchasableBouquet;
  variant: PurchaseVariant;
}

/**
 * What a visitor can do to buy a bouquet. Screens render this and never ask
 * whether online ordering is open: reopening it changes nothing in them.
 */
export function PurchaseAction({ bouquet, variant }: PurchaseActionProps) {
  if (ORDERING_ENABLED) {
    return <AddToCartButton bouquet={bouquet} variant={variant} />;
  }

  // A card only leads to the bouquet page, which carries the notice.
  return variant === "detail" ? (
    <OrderingSoonNotice bouquetName={bouquet.name} />
  ) : null;
}
