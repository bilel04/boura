"use client";

import Link from "next/link";
import { Container } from "@/components/ui/container";
import { useCategories } from "@/hooks/use-categories";
import { ORDERING_ENABLED } from "@/lib/features";
import { occasionHref } from "@/lib/occasions";
import { cn } from "@/lib/utils";

const LINK =
  "border-b-2 border-transparent py-3.5 whitespace-nowrap text-foreground transition-colors hover:border-gold hover:text-brand-dark";

// One link per category of the catalogue. On a narrow screen the row scrolls
// sideways instead of folding into a menu.
export function HeaderNav() {
  const { data: categories } = useCategories();

  return (
    <nav aria-label="Navigation principale" className="border-y border-foreground/10">
      <Container className="flex gap-4 overflow-x-auto no-scrollbar text-sm font-medium md:gap-8">
        <Link href="/bouquets" className={LINK}>
          Tous les bouquets
        </Link>
        {/* Deux liens, un seul affiché : l'ordre de lecture suit l'ordre visible */}
        {!ORDERING_ENABLED && (
          <Link href="/commande-en-ligne" className={cn(LINK, "md:hidden")}>
            Comment commander ?
          </Link>
        )}
        {categories?.map((category) => (
          <Link key={category.id} href={occasionHref(category)} className={LINK}>
            {category.name}
          </Link>
        ))}
        <Link href="/categories" className={LINK}>
          Toutes les occasions
        </Link>
        {!ORDERING_ENABLED && (
          <Link href="/commande-en-ligne" className={cn(LINK, "hidden text-brand-dark md:ml-auto md:block")}>
            Comment commander ?
          </Link>
        )}
      </Container>
    </nav>
  );
}
