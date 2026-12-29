"use client";

import Link from "next/link";
import { Container } from "@/components/ui/container";
import { useCategories } from "@/hooks/use-categories";
import { occasionHref } from "@/lib/occasions";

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
        {categories?.map((category) => (
          <Link key={category.id} href={occasionHref(category)} className={LINK}>
            {category.name}
          </Link>
        ))}
        <Link href="/categories" className={LINK}>
          Toutes les occasions
        </Link>
      </Container>
    </nav>
  );
}
