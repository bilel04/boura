import { ORDERING_ENABLED } from "@/lib/features";
import {
  PriceBlock as PriceBlockView,
  PromotionBadges as PromotionBadgesView,
} from "@boura/storefront/promotion";
import type { ComponentProps } from "react";

export function PromotionBadges(props: ComponentProps<typeof PromotionBadgesView>) {
  return <PromotionBadgesView {...props} ordering={ORDERING_ENABLED} />;
}

export function PriceBlock(props: ComponentProps<typeof PriceBlockView>) {
  return <PriceBlockView {...props} ordering={ORDERING_ENABLED} />;
}
