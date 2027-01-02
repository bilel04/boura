import { ORDERING_ENABLED } from "@/lib/features";
import {
  AddToCartButton,
  type PurchasableBouquet,
  type PurchaseVariant,
} from "./add-to-cart-button";
import { BouquetContact } from "./bouquet-contact";

interface PurchaseActionProps {
  bouquet: PurchasableBouquet;
  variant: PurchaseVariant;
  // Pendant la fermeture, la fiche annonce la disponibilité à demander
  status?: string;
  deliverableToday?: boolean;
}

/**
 * What a visitor can do to buy a bouquet. Screens render this and never ask
 * whether online ordering is open: reopening it changes nothing in them.
 */
export function PurchaseAction({
  bouquet,
  variant,
  status,
  deliverableToday = false,
}: PurchaseActionProps) {
  if (ORDERING_ENABLED) {
    return <AddToCartButton bouquet={bouquet} variant={variant} />;
  }

  // A card only leads to the bouquet page, which carries the contact actions.
  return variant === "detail" ? (
    <BouquetContact
      bouquet={{
        name: bouquet.name,
        slug: bouquet.slug ?? bouquet.id,
        price: bouquet.price,
        status,
        deliverableToday,
      }}
    />
  ) : null;
}
