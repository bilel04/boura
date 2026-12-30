'use client';

import { priceParam } from './catalogue-page-params';
import { ProductCard } from '@/components/cards/product-card';
import { EmptyState } from '@/components/errors/empty-state';
import { ErrorState } from '@/components/errors/error-state';
import { Container } from '@/components/ui/container';
import { PageShell } from '@/components/ui/page-shell';
import { SortSelect } from '@/components/ui/sort-select';
import { useBouquetFacets, useBouquets } from '@/hooks/use-bouquets';
import { useCategories, type CategoryListItem } from '@/hooks/use-categories';
import { useNewBadgeDays } from '@/hooks/use-settings';
import { useShopInfo } from '@/hooks/use-shop-info';
import { transformBouquetToCard } from '@/lib/api/transform-utils';
import type {
  BouquetFacets,
  ColorFacet,
  GetBouquetsParams,
} from '@/lib/api/types';
import { BOUQUETS_PAGE_SIZE, DEBOUNCE_DELAY } from '@/lib/constants';
import { ORDERING_ENABLED } from '@/lib/features';
import { whatsappHref } from '@/lib/site';
import { ORDER_MESSAGE } from '@/lib/whatsapp-message';
import { occasionHref, occasionTitle } from '@/lib/occasions';
import { cn } from '@/lib/utils';
import {
  ChevronRight,
  Loader2,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

type SortBy = NonNullable<GetBouquetsParams['sortBy']>;

interface BouquetsFilters {
  search: string;
  categories: string[];
  // Ranges as the API's facets give them; several can be ticked together.
  priceRanges: string[];
  // Only the bouquets the API announces for same-day delivery.
  deliverableToday: boolean;
  // Colour slugs from the facets; several can be ticked together.
  colors: string[];
  // The visitor's own choice; until there is one, the default depends on the facets.
  sortBy: SortBy | undefined;
}

const SORT_OPTIONS: { value: SortBy; label: string }[] = [
  { value: 'newest', label: 'Plus récents' },
  { value: 'price_asc', label: 'Prix croissant' },
  { value: 'price_desc', label: 'Prix décroissant' },
];

// Offered, and the default, only once the API has enough orders to rank on.
const POPULAR_OPTION: { value: SortBy; label: string } = {
  value: 'popular',
  label: 'Popularité',
};

const DELIVERABLE_TODAY_LABEL = ORDERING_ENABLED ? "Livrable aujourd'hui" : "Aujourd'hui, à confirmer";

// Matches the chip's `duration-200`, a little under it.
const CHIP_EXIT_MS = 180;

const GRID ='grid grid-cols-2 gap-5 xl:grid-cols-3';

const OUTLINE_BUTTON =
  'h-[50px] cursor-pointer rounded-full border-[1.5px] border-brand-dark px-7 text-[15px] font-semibold text-brand-dark transition-colors hover:bg-brand-dark hover:text-white disabled:cursor-default disabled:opacity-60';

function GridSkeleton() {
  return (
    <div className={cn(GRID, 'animate-fade-in motion-reduce:animate-none')}>
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <div key={i} className="overflow-hidden rounded-xl bg-surface">
          <div className="aspect-4/5 animate-pulse bg-soft" />
          <div className="space-y-3 p-4">
            <div className="h-5 w-3/4 animate-pulse rounded bg-soft" />
            <div className="h-4 w-1/3 animate-pulse rounded bg-soft" />
          </div>
        </div>
      ))}
    </div>
  );
}

function FilterGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div
      role="group"
      aria-label={title}
      className="flex flex-col gap-2.5 border-b border-foreground/12 py-4 first:pt-0"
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
    <label className="flex cursor-pointer items-center gap-2.5 text-[15px]">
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
        {count !== undefined && (
          <span className="text-sm text-subtle"> ({count})</span>
        )}
      </span>
    </label>
  );
}

function FacetsError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <p role="alert" className="text-sm text-subtle">
      {message}{' '}
      <button
        type="button"
        onClick={onRetry}
        className="cursor-pointer font-medium underline"
      >
        Réessayer
      </button>
    </p>
  );
}

function LoadMore({
  href,
  loading,
  onLoad,
}: {
  href?: string;
  loading: boolean;
  onLoad: () => void;
}) {
  const className = cn(
    OUTLINE_BUTTON,
    'inline-flex items-center gap-2 self-center',
    loading && 'cursor-default opacity-60',
  );
  const content = (
    <>
      {loading && <Loader2 aria-hidden className="size-4 animate-spin" />}
      Voir plus de bouquets
    </>
  );

  if (!href) {
    return (
      <button type="button" onClick={onLoad} disabled={loading} className={className}>
        {content}
      </button>
    );
  }
  return (
    <a
      href={href}
      onClick={(event) => {
        // Opening in a new tab keeps working
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        if (!loading) onLoad();
      }}
      className={className}
    >
      {content}
    </a>
  );
}

// Sans `Suspense` : React différerait la liste, invisible sans JavaScript. La
// page lit `searchParams`, elle n'est donc jamais générée à la compilation.
export function BouquetsCatalogue({
  occasion,
  initialPage = 1,
}: {
  /** The occasion this page is about: its filter is then part of the page. */
  occasion?: CategoryListItem;
  /** From `?page=N`, the address a crawler follows; visitors load more in place. */
  initialPage?: number;
}) {
  const basePath = occasion ? occasionHref(occasion) : '/bouquets';
  const pageCategories = occasion ? [occasion.id] : [];
  const [showFilters, setShowFilters] = useState(false);

  const searchParams = useSearchParams();
  const categoryFromUrl = occasion ? null : searchParams.get('category');
  // Le budget choisi sur l'accueil
  const priceFromUrl = priceParam(searchParams.get('prix') ?? undefined);

  const [filters, setFilters] = useState<BouquetsFilters>({
    // The header search form lands here with ?search=…
    search: searchParams.get('search') ?? '',
    categories: pageCategories,
    priceRanges: priceFromUrl ? [priceFromUrl] : [],
    deliverableToday: false,
    colors: [],
    sortBy: undefined,
  });

  const { data: categories = [] } = useCategories();
  const newBadgeDays = useNewBadgeDays();

  // Preselect the category from ?category=… once the categories are loaded
  const urlCategoryId = categoryFromUrl
    ? categories.find((cat) => cat.slug === categoryFromUrl)?.id
    : undefined;
  const [appliedUrlCategoryId, setAppliedUrlCategoryId] = useState<string>();
  if (urlCategoryId && urlCategoryId !== appliedUrlCategoryId) {
    setAppliedUrlCategoryId(urlCategoryId);
    setFilters((prev) => ({ ...prev, categories: [urlCategoryId] }));
  }

  const [debouncedSearch, setDebouncedSearch] = useState(filters.search);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(filters.search);
    }, DEBOUNCE_DELAY);

    return () => clearTimeout(timer);
  }, [filters.search]);

  // The counters follow the same filters as the list
  const {
    data: facets,
    isError: isFacetsError,
    refetch: refetchFacets,
  } = useBouquetFacets({
    search: debouncedSearch,
    categories: filters.categories,
    priceRanges: filters.priceRanges,
    deliverableToday: filters.deliverableToday,
    colors: filters.colors,
  });

  // "Popularité" leads only when the API says it has orders to rank on. The
  // last answer received stays in force when a later facets request fails.
  const [popularEnabled, setPopularEnabled] = useState<boolean>();
  if (facets && facets.popularEnabled !== popularEnabled) {
    setPopularEnabled(facets.popularEnabled);
  }

  const sortBy: SortBy =
    filters.sortBy ?? (popularEnabled ? 'popular' : 'newest');
  // A visitor who chose "Popularité" keeps it in the select whatever follows
  const sortOptions =
    popularEnabled || filters.sortBy === 'popular'
      ? [POPULAR_OPTION, ...SORT_OPTIONS]
      : SORT_OPTIONS;

  // The list does not wait for the facets: without a choice it asks for
  // `popular`, which the API sorts as `newest` while orders are too few, so it
  // loads once either way. Only facets that fail before any answer bring it
  // back to `newest`, to match what the select shows.
  const defaultSortBy: SortBy =
    popularEnabled === undefined && isFacetsError ? 'newest' : 'popular';

  // The numbered addresses only describe the unfiltered list
  const isUnfiltered =
    !debouncedSearch &&
    filters.categories.length === pageCategories.length &&
    filters.priceRanges.length === 0 &&
    !filters.deliverableToday &&
    filters.colors.length === 0 &&
    filters.sortBy === undefined;
  const startPage = isUnfiltered ? initialPage : 1;

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    isError,
  } = useBouquets({
    search: debouncedSearch,
    categories: filters.categories,
    priceRanges: filters.priceRanges,
    deliverableToday: filters.deliverableToday,
    colors: filters.colors,
    sortBy: filters.sortBy ?? defaultSortBy,
  }, startPage);

  // The price bands only come from the facets. The last ones received stay
  // usable, without counters, when a later facets request fails.
  const [priceBands, setPriceBands] = useState<BouquetFacets['priceRanges']>();
  if (facets && facets.priceRanges !== priceBands) {
    setPriceBands(facets.priceRanges);
  }
  // Une tranche inconnue venue de l'adresse est retirée dès que les tranches sont là
  const isKnownRange = (range: string) => !!facets?.priceRanges.some((band) => band.range === range);
  if (facets && !filters.priceRanges.every(isKnownRange)) {
    setFilters((prev) => ({ ...prev, priceRanges: prev.priceRanges.filter(isKnownRange) }));
  }

  // The colours only come from the facets. Every colour seen stays known, so a
  // ticked one that no longer matches the other filters keeps its chip label.
  const [knownColors, setKnownColors] = useState<Record<string, ColorFacet>>({});
  const hasNewColors = facets?.colors.some((color) => {
    const known = knownColors[color.slug];
    return known?.hex !== color.hex || known?.name !== color.name;
  });
  if (facets && hasNewColors) {
    setKnownColors((prev) => ({
      ...prev,
      ...Object.fromEntries(facets.colors.map((color) => [color.slug, color])),
    }));
  }

  const categoryCounts = facets
    ? new Map(facets.categories.map((facet) => [facet.id, facet.count]))
    : undefined;

  const toggleCategory = (categoryId: string) => {
    setFilters((prev) => ({
      ...prev,
      categories: prev.categories.includes(categoryId)
        ? prev.categories.filter((id) => id !== categoryId)
        : [...prev.categories, categoryId],
    }));
  };

  const togglePriceRange = (range: string) => {
    setFilters((prev) => ({
      ...prev,
      priceRanges: prev.priceRanges.includes(range)
        ? prev.priceRanges.filter((selected) => selected !== range)
        : [...prev.priceRanges, range],
    }));
  };

  const toggleColor = (slug: string) => {
    setFilters((prev) => ({
      ...prev,
      colors: prev.colors.includes(slug)
        ? prev.colors.filter((selected) => selected !== slug)
        : [...prev.colors, slug],
    }));
  };

  // A removed chip shrinks and fades before the filter really goes, so the
  // list does not jump under the visitor's finger. The removal runs after that
  // delay, so it must remove and never toggle: a filter cleared or unticked in
  // the meantime would otherwise come back.
  const [leavingChips, setLeavingChips] = useState<string[]>([]);
  const dismissChip = (chip: { key: string; remove: () => void }) => {
    if (leavingChips.includes(chip.key)) return;
    setLeavingChips((prev) => [...prev, chip.key]);
    setTimeout(() => {
      chip.remove();
      setLeavingChips((prev) => prev.filter((key) => key !== chip.key));
    }, CHIP_EXIT_MS);
  };

  const clearFilters = () => {
    setFilters((prev) => ({
      ...prev,
      search: '',
      categories: pageCategories,
      priceRanges: [],
      deliverableToday: false,
      colors: [],
    }));
  };

  const shop = useShopInfo();
  const categoryNames = new Map(categories.map((cat) => [cat.id, cat.name]));
  const bouquets = data?.pages.flatMap((page) => page.data) ?? [];
  const totalCount = data?.pages[0]?.pagination.total ?? 0;

  const lastPage = data?.pages.at(-1)?.pagination.page ?? startPage;

  const chips = [
    // The page's own occasion is its subject, not a filter to take off
    ...filters.categories.filter((id) => id !== occasion?.id).map((id) => ({
      key: id,
      label: categoryNames.get(id) ?? '',
      remove: () =>
        setFilters((prev) => ({
          ...prev,
          categories: prev.categories.filter((selected) => selected !== id),
        })),
    })),
    ...filters.priceRanges.map((range) => ({
      key: `price-${range}`,
      label: priceBands?.find((band) => band.range === range)?.label ?? '',
      remove: () =>
        setFilters((prev) => ({
          ...prev,
          priceRanges: prev.priceRanges.filter(
            (selected) => selected !== range,
          ),
        })),
    })),
    ...filters.colors.map((slug) => ({
      key: `color-${slug}`,
      label: knownColors[slug]?.name ?? slug,
      remove: () =>
        setFilters((prev) => ({
          ...prev,
          colors: prev.colors.filter((selected) => selected !== slug),
        })),
    })),
    ...(filters.deliverableToday
      ? [
          {
            key: 'deliverable-today',
            label: DELIVERABLE_TODAY_LABEL,
            remove: () =>
              setFilters((prev) => ({ ...prev, deliverableToday: false })),
          },
        ]
      : []),
  ];

  return (
    <PageShell>
      <Container>
        <nav
          aria-label="Fil d'Ariane"
          className="flex items-center gap-2 pt-6 text-sm text-subtle"
        >
          <Link href="/" className="transition-colors hover:text-brand-dark">
            Accueil
          </Link>
          <ChevronRight aria-hidden className="size-3.5" />
          {occasion && (
            <>
              <Link
                href="/categories"
                className="transition-colors hover:text-brand-dark"
              >
                Catégories
              </Link>
              <ChevronRight aria-hidden className="size-3.5" />
            </>
          )}
          <span aria-current="page" className="text-foreground">
            {occasion ? occasion.name : 'Nos Bouquets'}
          </span>
        </nav>

        <div className="pt-5">
          <h1 className="font-heading text-[clamp(2.25rem,4.4vw,3.375rem)] leading-[1.05] font-semibold text-brand-dark">
            {occasion ? occasionTitle(occasion.name) : 'Nos Bouquets'}
          </h1>
          {occasion?.description && (
            <p className="mt-3 max-w-[640px] text-[17px] leading-[1.55] whitespace-pre-line text-pretty text-muted-foreground">
              {occasion.description}
            </p>
          )}
          <p className="mt-2.5 text-[17px] text-muted-foreground">
            {ORDERING_ENABLED
              ? 'Composés à la main, livrés avec soin à Djerba'
              : 'La boutique confirme avec vous la disponibilité et le jour.'}
          </p>
        </div>

        <div className="grid items-start pt-8 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-10">
          <aside
            id="bouquets-filters"
            aria-label="Filtres"
            className={cn(
              'flex flex-col gap-1.5 lg:sticky lg:top-4',
              // Below lg the panel unfolds and folds instead of appearing: its
              // height, padding and opacity move together, and `invisible` keeps
              // the closed panel out of the tab order once it has folded.
              'max-lg:order-2 max-lg:overflow-hidden max-lg:rounded-[18px] max-lg:bg-surface max-lg:px-5 max-lg:transition-all max-lg:duration-300 max-lg:ease-out motion-reduce:max-lg:transition-none',
              showFilters
                ? 'max-lg:mb-5 max-lg:max-h-240 max-lg:py-5 max-lg:opacity-100'
                : 'max-lg:invisible max-lg:max-h-0 max-lg:py-0 max-lg:opacity-0',
            )}
          >
            {categories.length > 0 && (
              <FilterGroup title="Occasion">
                {occasion && (
                  <Link
                    href="/bouquets"
                    className="text-[15px] transition-colors hover:text-brand-dark"
                  >
                    Tous les bouquets
                  </Link>
                )}
                {categories.map((category) =>
                  occasion ? (
                    <Link
                      key={category.id}
                      href={occasionHref(category)}
                      aria-current={category.id === occasion.id ? 'page' : undefined}
                      className="text-[15px] transition-colors hover:text-brand-dark aria-[current=page]:font-semibold aria-[current=page]:text-brand-dark"
                    >
                      {category.name}
                    </Link>
                  ) : (
                    <FilterCheckbox
                      key={category.id}
                      label={category.name}
                      count={categoryCounts && (categoryCounts.get(category.id) ?? 0)}
                      checked={filters.categories.includes(category.id)}
                      onChange={() => toggleCategory(category.id)}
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
                    checked={filters.priceRanges.includes(band.range)}
                    onChange={() => togglePriceRange(band.range)}
                  />
                ))}
                {isFacetsError && (
                  <FacetsError
                    message={
                      priceBands
                        ? 'Compteurs indisponibles.'
                        : 'Filtres de prix indisponibles.'
                    }
                    onRetry={() => refetchFacets()}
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
                    checked={filters.colors.includes(color.slug)}
                    onChange={() => toggleColor(color.slug)}
                  />
                ))}
              </FilterGroup>
            )}
            {facets && (
              <FilterGroup title="Livraison">
                <FilterCheckbox
                  label={DELIVERABLE_TODAY_LABEL}
                  count={facets.deliverableToday}
                  checked={filters.deliverableToday}
                  onChange={() =>
                    setFilters((prev) => ({
                      ...prev,
                      deliverableToday: !prev.deliverableToday,
                    }))
                  }
                />
              </FilterGroup>
            )}
          </aside>

          {/* Below lg the column dissolves into the grid: the search bar and its
              buttons come first, then the filters they open, then the results. */}
          <div className="flex min-w-0 flex-col gap-5 max-lg:contents">
            <div className="flex flex-wrap items-center gap-3 max-lg:order-1 max-lg:mb-5">
              <label className="flex h-12 min-w-55 flex-1 items-center gap-2.5 rounded-full border-[1.5px] border-border bg-surface px-4.5 text-subtle transition-colors focus-within:border-brand">
                <Search aria-hidden className="size-4 shrink-0" />
                <input
                  type="search"
                  value={filters.search}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, search: e.target.value }))
                  }
                  placeholder="Rechercher un bouquet…"
                  aria-label="Rechercher un bouquet"
                  className="min-w-0 flex-1 bg-transparent text-[15px] text-foreground outline-none"
                />
              </label>

              <button
                type="button"
                onClick={() => setShowFilters((open) => !open)}
                aria-expanded={showFilters}
                aria-controls="bouquets-filters"
                className={cn(
                  'flex h-12 cursor-pointer items-center gap-2 rounded-full border-[1.5px] px-4.5 font-medium transition-[background-color,border-color,color,transform] duration-300 active:scale-95 motion-reduce:transition-none lg:hidden',
                  // Pressed while the panel is open, so the button reads as a toggle
                  showFilters
                    ? 'border-brand-dark bg-brand-dark text-white'
                    : 'border-border bg-surface',
                )}
              >
                <SlidersHorizontal aria-hidden className="size-4" />
                Filtres
                {chips.length > 0 && (
                  <span
                    className={cn(
                      'flex size-5 items-center justify-center rounded-full text-xs font-semibold',
                      showFilters
                        ? 'bg-white text-brand-dark'
                        : 'bg-brand text-white',
                    )}
                  >
                    <span className="sr-only">Filtres actifs : </span>
                    {chips.length}
                  </span>
                )}
              </button>

              <SortSelect
                label="Trier les bouquets"
                value={sortBy}
                options={sortOptions}
                onValueChange={(next) =>
                  setFilters((prev) => ({ ...prev, sortBy: next }))
                }
                className="max-sm:w-full"
              />
            </div>

            <div className="flex min-w-0 flex-col gap-5 max-lg:order-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm text-subtle" aria-live="polite">
                {!isLoading &&
                  !isError &&
                  `${totalCount} bouquet${totalCount > 1 ? 's' : ''}${ORDERING_ENABLED ? ` disponible${totalCount > 1 ? 's' : ''}` : ''}`}
              </span>

              {chips.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {chips.map((chip) => (
                    <button
                      key={chip.key}
                      type="button"
                      onClick={() => dismissChip(chip)}
                      aria-label={`Retirer le filtre ${chip.label}`}
                      className={cn(
                        // Pops in when the filter is added; the fill mode is
                        // "backwards" so the leaving state below can take over.
                        'flex h-8.5 animate-fade-in-scale cursor-pointer items-center gap-1.5 rounded-full bg-brand/10 px-3 text-[13px] font-medium text-brand-dark transition-[opacity,transform,background-color] duration-200 animation-duration-[250ms] fill-mode-[backwards] hover:bg-brand/20 motion-reduce:animate-none motion-reduce:transition-none',
                        leavingChips.includes(chip.key) &&
                          'pointer-events-none scale-90 opacity-0',
                      )}
                    >
                      {chip.label}
                      <X aria-hidden className="size-3.5" />
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="h-8.5 cursor-pointer px-3 text-[13px] font-medium text-subtle underline"
                  >
                    Tout effacer
                  </button>
                </div>
              )}
            </div>

            {isLoading ? (
              <GridSkeleton />
            ) : isError ? (
              <ErrorState
                title="Impossible de charger les bouquets"
                message="Une erreur est survenue lors du chargement. Veuillez réessayer."
                onRetry={() => window.location.reload()}
              />
            ) : bouquets.length === 0 && !ORDERING_ENABLED ? (
              <EmptyState
                title="Aucun bouquet avec ces filtres"
                message="Élargissez la recherche, ou dites à la boutique ce que vous cherchez."
                actionLabel="Voir tous les bouquets"
                actionHref={occasion ? '/bouquets' : undefined}
                onAction={occasion ? undefined : clearFilters}
              >
                <a
                  href={whatsappHref(ORDER_MESSAGE, shop.phone)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center font-medium text-brand-dark underline"
                >
                  Écrire sur WhatsApp
                </a>
              </EmptyState>
            ) : bouquets.length === 0 ? (
              <EmptyState
                title="Aucun bouquet ne correspond"
                message="Essayez de retirer un filtre."
                actionLabel="Effacer les filtres"
                onAction={clearFilters}
              />
            ) : (
              <>
                {startPage > 1 && (
                  <Link
                    href={startPage > 2 ? `${basePath}?page=${startPage - 1}` : basePath}
                    className="self-center text-[15px] font-medium text-brand-dark underline"
                  >
                    Bouquets précédents
                  </Link>
                )}
                <div className={GRID}>
                  {bouquets.map((bouquet, index) => (
                    // Plays when a card first appears: after a filter or a search,
                    // and for the cards "Voir plus" adds, not again for the others.
                    <div
                      key={bouquet.id}
                      className="animate-fade-in-up motion-reduce:animate-none"
                      style={{
                        animationDuration: '400ms',
                        // Nothing stays applied once played: a lingering transform
                        // would re-render the card's text on its own layer
                        animationFillMode: 'backwards',
                        animationDelay: `${(index % BOUQUETS_PAGE_SIZE) * 40}ms`,
                      }}
                    >
                      <ProductCard
                        {...transformBouquetToCard(bouquet, newBadgeDays)}
                        category={categoryNames.get(bouquet.categoryId)}
                      />
                    </div>
                  ))}
                </div>

                {hasNextPage && (
                  <LoadMore
                    // A real address for crawlers and visitors without JavaScript
                    href={isUnfiltered ? `${basePath}?page=${lastPage + 1}` : undefined}
                    loading={isFetchingNextPage}
                    onLoad={() => fetchNextPage()}
                  />
                )}
              </>
            )}
            </div>
          </div>
        </div>
      </Container>
    </PageShell>
  );
}
