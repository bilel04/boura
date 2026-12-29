"use client";

import { Flower2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCategories } from "@/hooks/use-categories";
import { occasionHref } from "@/lib/occasions";

// The occasions of the catalogue, as a row of round photos.
export function QuickCategories() {
  const { data: categories, isLoading } = useCategories();

  if (isLoading) {
    return (
      <div className="flex gap-4 overflow-x-auto no-scrollbar pt-10 md:gap-8">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="size-26 shrink-0 animate-pulse rounded-full bg-soft" />
        ))}
      </div>
    );
  }

  const active = categories
    ?.filter((category) => category.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  if (!active || active.length === 0) {
    return null;
  }

  return (
    <nav
      aria-label="Occasions"
      className="flex gap-4 overflow-x-auto no-scrollbar pt-10 pb-2 md:gap-8"
    >
      {active.map((category, index) => (
        <Link
          key={category.id}
          href={occasionHref(category)}
          style={{ animationDelay: `${index * 80}ms` }}
          className="group flex w-29 shrink-0 animate-fade-in-scale flex-col items-center gap-2.5 text-center text-[15px] font-medium text-foreground transition-colors hover:text-brand-dark motion-reduce:animate-none"
        >
          <span className="relative flex size-26 items-center justify-center overflow-hidden rounded-full bg-soft text-brand-dark transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none">
            {category.imageUrl ? (
              <Image src={category.imageUrl} alt="" fill sizes="104px" className="object-cover" />
            ) : (
              <Flower2 aria-hidden className="size-8" />
            )}
          </span>
          {category.name}
        </Link>
      ))}
    </nav>
  );
}
