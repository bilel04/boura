"use client";

import { useCategories } from "@/hooks/use-categories";
import { useDeliveryZones } from "@/hooks/use-delivery-zones";
import { cn } from "@/lib/utils";
import { ArrowRight, Calendar, Gift, MapPin, type LucideIcon } from "lucide-react";
import Form from "next/form";

const CONTROL =
  "h-12.5 w-full appearance-none rounded-lg border-[1.5px] border-border bg-surface pr-3.5 pl-10 text-[15px] text-foreground outline-none transition-colors focus:border-brand";

function FinderField({
  label,
  icon: Icon,
  children,
}: {
  label: string;
  icon: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-[13px] font-medium text-muted-foreground">
      {label}
      <span className="relative">
        <Icon
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-brand-dark"
        />
        {children}
      </span>
    </label>
  );
}

// The "three choices" form next to the home banner. It opens the catalogue
// filtered by occasion; the delivery town and date travel in the URL but the
// catalogue does not filter on them yet.
export function BouquetFinder({ className }: { className?: string }) {
  const { data: categories } = useCategories();
  const { data: zones } = useDeliveryZones();

  const occasions = categories
    ?.filter((category) => category.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder);
  const activeZones = zones?.filter((zone) => zone.isActive);

  return (
    <Form
      action="/bouquets"
      className={cn("flex flex-col gap-4 rounded-2xl bg-surface p-7 shadow-lg", className)}
    >
      <div>
        <h2 className="font-heading text-[26px] font-semibold text-brand-dark">
          Que cherchez-vous ?
        </h2>
        <p className="mt-1.5 text-[15px] text-muted-foreground">
          Trouvez le bouquet idéal en trois choix.
        </p>
      </div>

      <FinderField label="Pour" icon={Gift}>
        <select name="category" defaultValue="" className={CONTROL}>
          <option value="">Toutes les occasions</option>
          {occasions?.map((category) => (
            <option key={category.id} value={category.slug}>
              {category.name}
            </option>
          ))}
        </select>
      </FinderField>

      <FinderField label="Ville de livraison" icon={MapPin}>
        <select name="zone" defaultValue="" className={CONTROL}>
          <option value="">Toute l&rsquo;île de Djerba</option>
          {activeZones?.map((zone) => (
            <option key={zone.id} value={zone.name}>
              {zone.name}
            </option>
          ))}
        </select>
      </FinderField>

      <FinderField label="Date de livraison" icon={Calendar}>
        <input type="date" name="date" className={CONTROL} />
      </FinderField>

      <button
        type="submit"
        className="mt-1 inline-flex h-12.5 cursor-pointer items-center justify-center gap-2.5 rounded-full bg-brand px-6 text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark"
      >
        Voir la sélection
        <ArrowRight aria-hidden className="size-4" />
      </button>
    </Form>
  );
}
