import type { CategoryListItem } from '@/hooks/use-categories';
import type { BouquetFacets } from '@/lib/api/types';
import { ORDERING_ENABLED } from '@/lib/features';
import { occasionHref } from '@/lib/occasions';
import { cn } from '@/lib/utils';
import Link from 'next/link';

export const DELIVERABLE_TODAY_LABEL = ORDERING_ENABLED ? "Livrable aujourd'hui" : "Aujourd'hui, à confirmer";

export interface FilterFieldsProps {
  occasion?: CategoryListItem;
  categories: CategoryListItem[];
  selected: { categories: string[]; priceRanges: string[]; colors: string[]; deliverableToday: boolean };
  facets?: BouquetFacets;
  priceBands?: BouquetFacets['priceRanges'];
  isFacetsError: boolean;
  onRetryFacets: () => void;
  onToggleCategory: (slug: string) => void;
  onTogglePriceRange: (range: string) => void;
  onToggleColor: (slug: string) => void;
  onToggleDeliverable: () => void;
}

// Dans le panneau, toute la ligne fait une cible de 46 px
const ROW = 'flex min-h-11.5 cursor-pointer items-center gap-2.5 text-[15px] lg:min-h-0';

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div
      role="group"
      aria-label={title}
      className="flex flex-col border-b border-foreground/12 py-4 first:pt-0 lg:gap-2.5"
    >
      <h2 className="mb-1 text-[15px] font-semibold">{title}</h2>
      {children}
    </div>
  );
}

function FilterCheckbox({
  label,
  count,
  checked,
  onChange,
  swatch,
}: {
  label: string;
  // Bouquets matching the other filters; unknown until the facets have loaded.
  count?: number;
  checked: boolean;
  onChange: () => void;
  // A colour typed in by the shop owner, shown before the label.
  swatch?: string;
}) {
  return (
    <label className={ROW}>
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="size-4.5 shrink-0 accent-brand-dark"
      />
      {swatch && (
        // The hairline keeps a white swatch visible on the ivory background
        <span
          aria-hidden
          className="size-4.5 shrink-0 rounded-full border border-foreground/25"
          style={{ backgroundColor: swatch }}
        />
      )}
      <span className={cn(count === 0 && !checked && 'text-subtle')}>
        {label}
        {count !== undefined && <span className="text-sm text-subtle"> ({count})</span>}
      </span>
    </label>
  );
}

export function FacetsError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <p role="alert" className="text-sm text-subtle">
      {message}{' '}
      <button type="button" onClick={onRetry} className="cursor-pointer font-medium underline">
        Réessayer
      </button>
    </p>
  );
}

/** Les groupes de filtres, partagés par la colonne et le panneau mobile. */
export function FilterFields({
  occasion,
  categories,
  selected,
  facets,
  priceBands,
  isFacetsError,
  onRetryFacets,
  onToggleCategory,
  onTogglePriceRange,
  onToggleColor,
  onToggleDeliverable,
}: FilterFieldsProps) {
  const categoryCounts = facets && new Map(facets.categories.map((facet) => [facet.id, facet.count]));
  const link = cn(ROW, 'transition-colors hover:text-brand-dark');

  return (
    <>
      {categories.length > 0 && (
        <FilterGroup title="Occasion">
          {occasion && (
            <Link href="/bouquets" className={link}>
              Tous les bouquets
            </Link>
          )}
          {categories.map((category) =>
            occasion ? (
              <Link
                key={category.id}
                href={occasionHref(category)}
                aria-current={category.id === occasion.id ? 'page' : undefined}
                className={cn(link, 'aria-[current=page]:font-semibold aria-[current=page]:text-brand-dark')}
              >
                {category.name}
              </Link>
            ) : (
              <FilterCheckbox
                key={category.id}
                label={category.name}
                count={categoryCounts && (categoryCounts.get(category.id) ?? 0)}
                checked={selected.categories.includes(category.slug ?? '')}
                onChange={() => onToggleCategory(category.slug ?? '')}
              />
            ),
          )}
        </FilterGroup>
      )}
      {(priceBands || isFacetsError) && (
        <FilterGroup title="Prix">
          {priceBands?.map((band) => (
            <FilterCheckbox
              key={band.range}
              label={band.label}
              count={facets && band.count}
              checked={selected.priceRanges.includes(band.range)}
              onChange={() => onTogglePriceRange(band.range)}
            />
          ))}
          {isFacetsError && (
            <FacetsError
              message={priceBands ? 'Compteurs indisponibles.' : 'Filtres de prix indisponibles.'}
              onRetry={onRetryFacets}
            />
          )}
        </FilterGroup>
      )}
      {facets && facets.colors.length > 0 && (
        <FilterGroup title="Couleur">
          {facets.colors.map((color) => (
            <FilterCheckbox
              key={color.slug}
              label={color.name}
              count={color.count}
              swatch={color.hex}
              checked={selected.colors.includes(color.slug)}
              onChange={() => onToggleColor(color.slug)}
            />
          ))}
        </FilterGroup>
      )}
      {facets && (
        <FilterGroup title="Livraison">
          <FilterCheckbox
            label={DELIVERABLE_TODAY_LABEL}
            count={facets.deliverableToday}
            checked={selected.deliverableToday}
            onChange={onToggleDeliverable}
          />
        </FilterGroup>
      )}
    </>
  );
}
