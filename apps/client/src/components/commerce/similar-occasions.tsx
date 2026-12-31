"use client";

import { OccasionArch } from "@/app/occasions/occasion-arch";
import { useCategories } from "@/hooks/use-categories";
import { occasionHref } from "@/lib/occasions";
import { Flower2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

/** Choisir une occasion pour retrouver un bouquet ; sans liste, rien ne s'affiche. */
export function SimilarOccasions() {
  const { data: categories } = useCategories();
  if (!categories?.length) return null;

  return (
    <section aria-labelledby="similar-title" className="mt-4 w-full">
      <h2 id="similar-title" className="font-heading text-2xl font-semibold text-balance text-brand-dark md:text-3xl">
        Trouver un bouquet similaire
      </h2>
      <p className="text-muted-foreground">Pour quelle occasion ?</p>
      <ul className="mt-4 flex flex-wrap justify-center gap-2.5 md:gap-5">
        {categories.map((category) => (
          <li key={category.id} className="md:w-44">
            <Link
              href={occasionHref(category)}
              className="group flex min-h-11.5 items-center gap-2.5 rounded-full border border-border bg-surface py-1 pr-4 pl-1 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand md:flex-col md:rounded-none md:border-0 md:bg-transparent md:p-0"
            >
              <span className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-soft text-rose md:hidden">
                {category.imageUrl ? (
                  <Image src={category.imageUrl} alt="" fill sizes="36px" className="object-cover" />
                ) : (
                  <Flower2 aria-hidden className="size-4" />
                )}
              </span>
              <OccasionArch imageUrl={category.imageUrl} sizes="176px" className="hidden aspect-9/10 w-full md:flex" />
              {category.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
