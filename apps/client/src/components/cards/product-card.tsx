import { PurchaseAction } from "@/components/commerce/purchase-action";
import { ORDERING_ENABLED } from "@/lib/features";
import { ProductCardView } from "@boura/storefront/product-card";
import Image from "next/image";
import Link from "next/link";

interface ProductCardProps {
  id: string;
  name: string;
  description: string;
  price: number;
  compareAtPrice?: number;
  badge?: string;
  isNew?: boolean;
  deliverableToday?: boolean;
  imageUrl?: string;
  isFeatured?: boolean;
  isAvailable?: boolean;
  slug: string;
  // Category name, shown above the title in the catalogue.
  category?: string;
}

export function ProductCard({ id, isAvailable = true, slug, ...card }: ProductCardProps) {
  if (!isAvailable) {
    return null;
  }

  const bouquet = { id, name: card.name, price: card.price, imageUrl: card.imageUrl, slug };
  return (
    <ProductCardView
      {...card}
      href={`/bouquets/${slug}`}
      ordering={ORDERING_ENABLED}
      link={Link}
      image={Image}
      overlay={<PurchaseAction bouquet={bouquet} variant="card-overlay" />}
      inline={<PurchaseAction bouquet={bouquet} variant="card-inline" />}
    />
  );
}
