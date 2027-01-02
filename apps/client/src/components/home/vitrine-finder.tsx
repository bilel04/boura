"use client";

import { Button } from "@/components/ui/button";
import { useBouquetFacets } from "@/hooks/use-bouquets";
import { useCategories } from "@/hooks/use-categories";
import { ArrowRight, Truck } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { useState } from "react";

const PILL =
  "flex min-h-11 cursor-pointer items-center rounded-full border-[1.5px] border-field px-4 text-[15px] font-medium transition-colors";

/** La recherche de la vitrine : une occasion, et un budget si on veut. */
export function VitrineFinder() {
  const { data: categories } = useCategories();
  // Les tranches de prix sont celles du catalogue ; sans réponse, pas de budget
  const { data: facets } = useBouquetFacets({
    search: "",
    categories: [],
    priceRanges: [],
    deliverableToday: false,
    colors: [],
  });
  const [budget, setBudget] = useState<string>();

  const occasions = categories
    ?.filter((category) => category.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  return (
    <Form action="/bouquets" className="flex h-full flex-col gap-4 rounded-2xl bg-surface p-7 shadow-lg">
      <fieldset>
        <legend className="mb-3 font-heading text-[26px] font-semibold text-brand-dark">
          Pour quelle occasion ?
        </legend>
        <div className="flex flex-wrap gap-2">
          {[{ slug: "", name: "Toutes" }, ...(occasions ?? [])].map(({ slug, name }) => (
            <label key={slug}>
              <input type="radio" name="category" value={slug} defaultChecked={slug === ""} className="peer sr-only" />
              <span
                className={`${PILL} peer-checked:border-brand-dark peer-checked:bg-brand-dark peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-brand peer-focus-visible:ring-offset-2`}
              >
                {name}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {facets && facets.priceRanges.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-[15px] font-medium">
            Budget en DT <span className="text-muted-foreground">(facultatif)</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {facets.priceRanges.map(({ range, label }) => (
              <button
                key={range}
                type="button"
                aria-pressed={budget === range}
                onClick={() => setBudget(budget === range ? undefined : range)}
                className={`${PILL} aria-pressed:border-brand-dark aria-pressed:bg-brand-dark aria-pressed:text-white`}
              >
                {label.replace(/\s*DT$/, "")}
              </button>
            ))}
          </div>
          {budget && <input type="hidden" name="prix" value={budget} />}
        </fieldset>
      )}

      <Button type="submit" className="mt-1">
        Découvrir les bouquets
        <ArrowRight aria-hidden />
      </Button>
      <Link
        href="/livraison"
        className="inline-flex min-h-11 items-center justify-center gap-2 font-medium text-brand-dark underline underline-offset-4"
      >
        <Truck aria-hidden className="size-5" />
        Vérifier la livraison
      </Link>
    </Form>
  );
}
