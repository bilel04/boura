'use client';

import { OccasionHeader } from '@/app/occasions/occasion-header';
import { OccasionRibbon } from '@/app/occasions/occasion-ribbon';
import { ProductCard } from '@/components/cards/product-card';
import { CustomBouquetActions } from '@/components/commerce/custom-bouquet';
import { EmptyState } from '@/components/errors/empty-state';
import { ErrorState } from '@/components/errors/error-state';
import { Container } from '@/components/ui/container';
import { PageShell } from '@/components/ui/page-shell';
import { SortSelect } from '@/components/ui/sort-select';
import { useBouquetFacets, useBouquets } from '@/hooks/use-bouquets';
import { useCatalogueReturn } from '@/hooks/use-catalogue-return';
import { useCategories, type CategoryListItem } from '@/hooks/use-categories';
import { useOnline } from '@/hooks/use-online';
import { useNewBadgeDays } from '@/hooks/use-settings';
import { useShopInfo } from '@/hooks/use-shop-info';
import { transformBouquetToCard } from '@/lib/api/transform-utils';
import type { BouquetFacets, ColorFacet } from '@/lib/api/types';
import { BOUQUETS_PAGE_SIZE, DEBOUNCE_DELAY } from '@/lib/constants';
import { ORDERING_ENABLED } from '@/lib/features';
import { whatsappHref } from '@/lib/site';
import { searchMessage, customOccasionMessage } from '@/lib/whatsapp-message';
import { occasionHref } from '@/lib/occasions';
import { cn } from '@/lib/utils';
import { ChevronRight, Flower2, Info, Loader2, Search, WifiOff, X } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import {
  EMPTY_SELECTION,
  listParams,
  normalize,
  pageNumber,
  parseSelection,
  selectionQuery,
  withQuery,
  type Selection,
  type SortBy,
} from './catalogue-page-params';
import { DELIVERABLE_TODAY_LABEL, FilterFields, type FilterFieldsProps } from './filter-fields';
import { FilterSheet } from './filter-sheet';
import { ShareButton } from './share-button';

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
      {loading ? 'Chargement…' : 'Voir plus de bouquets'}
    </>
  );

  if (!href) {
    return (
      <button type="button" onClick={onLoad} disabled={loading} aria-busy={loading} className={className}>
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

  const searchParams = useSearchParams();
  const urlQuery = searchParams.toString();
  const readUrl = () => {
    const selection = parseSelection((name) => searchParams.get(name));
    // La page d'une occasion tient la sienne de son adresse
    return occasion ? { ...selection, categories: [] } : selection;
  };

  const [filters, setFilters] = useState<Selection>(readUrl);
  const [debouncedSearch, setDebouncedSearch] = useState(filters.search);
  // L'adresse de la sélection affichée
  const query = selectionQuery({ ...filters, search: debouncedSearch });
  // Une adresse qui change sans dire la même chose vient d'ailleurs (recherche
  // de l'en-tête, « Retour ») : elle s'impose à la sélection
  const [seenQuery, setSeenQuery] = useState(urlQuery);
  if (urlQuery !== seenQuery) {
    setSeenQuery(urlQuery);
    const next = readUrl();
    if (selectionQuery(next) !== query) {
      setFilters(next);
      setDebouncedSearch(next.search);
    }
  }

  const { data: categories = [], isPending: categoriesPending } = useCategories();
  const newBadgeDays = useNewBadgeDays();
  const online = useOnline();

  // L'adresse suit la sélection, sans entrée d'historique : « Retour » quitte le
  // catalogue, pas un filtre
  const inAddressOnly = !!occasion;
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const written = parseSelection((name) => params.get(name));
    if (selectionQuery(inAddressOnly ? { ...written, categories: [] } : written) === query) return;
    window.history.replaceState(null, '', withQuery(basePath, query));
  }, [query, basePath, inAddressOnly]);

  // La recherche n'agit qu'après une courte pause
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(filters.search), DEBOUNCE_DELAY);
    return () => clearTimeout(timer);
  }, [filters.search]);

  const select = (change: (previous: Selection) => Selection) =>
    setFilters((previous) => normalize(change(previous)));

  const categoryIds = occasion
    ? [occasion.id]
    : filters.categories.flatMap((slug) => categories.find((cat) => cat.slug === slug)?.id ?? []);
  // Les occasions de l'adresse ne se traduisent qu'une fois la liste lue
  const ready = !!occasion || filters.categories.length === 0 || !categoriesPending;
  // Sans la liste des occasions, on ne sait pas si elle est inconnue : pas de bandeau
  const unknownOccasion =
    !occasion && filters.categories.length > 0 && categories.length > 0 && categoryIds.length === 0;

  // The counters follow the same filters as the list
  const {
    data: facets,
    isError: isFacetsError,
    refetch: refetchFacets,
  } = useBouquetFacets(
    {
      search: debouncedSearch,
      categories: categoryIds,
      priceRanges: filters.priceRanges,
      deliverableToday: filters.deliverableToday,
      colors: filters.colors,
    },
    ready,
  );

  // Une couleur inconnue venue de l'adresse est retirée : la liste sans aucun
  // filtre donne celles qui existent
  const { data: allFacets } = useBouquetFacets(
    { search: '', categories: [], priceRanges: [], deliverableToday: false, colors: [] },
    filters.colors.length > 0,
  );
  const isKnownColor = (slug: string) => !!allFacets?.colors.some((color) => color.slug === slug);
  if (allFacets && !filters.colors.every(isKnownColor)) {
    setFilters((prev) => ({ ...prev, colors: prev.colors.filter(isKnownColor) }));
  }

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
  const isUnfiltered = !query;
  const startPage = isUnfiltered ? (urlQuery ? pageNumber(searchParams.get('page')) : initialPage) : 1;

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    isFetching,
    fetchStatus,
    isLoading,
    isError,
    refetch,
  } = useBouquets(
    listParams({ ...filters, search: debouncedSearch }, categoryIds, filters.sortBy ?? defaultSortBy),
    startPage,
    ready,
  );
  const loadNext = useCallback(() => void fetchNextPage(), [fetchNextPage]);
  const { grid, remember, highlighted } = useCatalogueReturn({
    batches: data?.pages.length ?? 0,
    hasNextPage,
    isFetching,
    failed: isFetchNextPageError || !online,
    fetchNextPage: loadNext,
  });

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

  const toggle = (key: 'categories' | 'priceRanges' | 'colors') => (value: string) =>
    select((prev) => ({
      ...prev,
      [key]: prev[key].includes(value)
        ? prev[key].filter((selected) => selected !== value)
        : [...prev[key], value],
    }));

  // A removed chip shrinks and fades before the filter really goes, so the
  // list does not jump under the visitor's finger. The removal runs after that
  // delay, so it must remove and never toggle: a filter cleared or unticked in
  // the meantime would otherwise come back.
  const [leavingChips, setLeavingChips] = useState<string[]>([]);
  const dismissChip = (chip: { key: string; remove: () => void }, button: HTMLElement) => {
    if (leavingChips.includes(chip.key)) return;
    setLeavingChips((prev) => [...prev, chip.key]);
    // Le focus passe à la pastille suivante, sinon au nombre de bouquets
    const next = button.nextElementSibling;
    setTimeout(() => {
      chip.remove();
      setLeavingChips((prev) => prev.filter((key) => key !== chip.key));
      if (next instanceof HTMLElement && next.hasAttribute('data-chip') && next.isConnected) next.focus();
      else document.getElementById('bouquets-count')?.focus({ preventScroll: true });
    }, CHIP_EXIT_MS);
  };

  // Le tri reste, et la page d'une occasion reste la sienne
  const clearFilters = () => {
    setDebouncedSearch('');
    select((prev) => ({ ...EMPTY_SELECTION, sortBy: prev.sortBy }));
  };

  const shop = useShopInfo();
  const categoryNames = new Map(categories.map((cat) => [cat.id, cat.name]));
  const bouquets = data?.pages.flatMap((page) => page.data) ?? [];
  const totalCount = data?.pages[0]?.pagination.total;
  const lastPage = data?.pages.at(-1)?.pagination.page ?? startPage;
  const shownCount = (startPage - 1) * BOUQUETS_PAGE_SIZE + bouquets.length;
  // Hors connexion, React Query met la requête en attente sans la déclarer en erreur
  const listFailed = !data && (isError || fetchStatus === 'paused');
  const loading = !listFailed && !data && (isLoading || !ready);

  const chips = [
    ...filters.categories.flatMap((slug) => {
      const category = categories.find((cat) => cat.slug === slug);
      return category
        ? [{ key: `category-${slug}`, label: category.name, remove: () => removeValue('categories', slug) }]
        : [];
    }),
    ...filters.priceRanges.map((range) => ({
      key: `price-${range}`,
      label: priceBands?.find((band) => band.range === range)?.label ?? '',
      remove: () => removeValue('priceRanges', range),
    })),
    ...filters.colors.map((slug) => ({
      key: `color-${slug}`,
      label: knownColors[slug]?.name ?? slug,
      remove: () => removeValue('colors', slug),
    })),
    ...(filters.deliverableToday
      ? [
          {
            key: 'deliverable-today',
            label: DELIVERABLE_TODAY_LABEL,
            remove: () => select((prev) => ({ ...prev, deliverableToday: false })),
          },
        ]
      : []),
  ];

  function removeValue(key: 'categories' | 'priceRanges' | 'colors', value: string) {
    select((prev) => ({ ...prev, [key]: prev[key].filter((selected) => selected !== value) }));
  }

  const fields: FilterFieldsProps = {
    occasion,
    categories,
    selected: filters,
    facets,
    priceBands,
    isFacetsError,
    onRetryFacets: () => refetchFacets(),
    onToggleCategory: toggle('categories'),
    onTogglePriceRange: toggle('priceRanges'),
    onToggleColor: toggle('colors'),
    onToggleDeliverable: () => select((prev) => ({ ...prev, deliverableToday: !prev.deliverableToday })),
  };

  const note = ORDERING_ENABLED
    ? 'Composés à la main, livrés avec soin à Djerba'
    : 'La boutique confirme avec vous la disponibilité et le jour.';
  const chipClass = 'flex min-h-11 shrink-0 cursor-pointer items-center';
  const emptyOccasion = !ORDERING_ENABLED && occasion?.bouquetCount === 0;
  const wanted = searchMessage(
    [...(occasion ? [occasion.name] : []), ...chips.map((chip) => chip.label)],
    debouncedSearch,
  );
  const chipButtons = (onlyRemove: boolean) =>
    chips.map((chip) => (
      <button
        key={chip.key}
        type="button"
        data-chip
        onClick={(event) => dismissChip(chip, event.currentTarget)}
        aria-label={`Retirer le filtre ${chip.label}`}
        className={cn(
          // Pops in when the filter is added; the fill mode is
          // "backwards" so the leaving state below can take over.
          chipClass,
          'animate-fade-in-scale gap-1.5 rounded-full bg-brand/10 px-4 text-sm font-medium text-brand-dark transition-[opacity,transform,background-color] duration-200 animation-duration-[250ms] fill-mode-[backwards] hover:bg-brand/20 motion-reduce:animate-none motion-reduce:transition-none',
          !onlyRemove && leavingChips.includes(chip.key) && 'pointer-events-none scale-90 opacity-0',
        )}
      >
        {chip.label}
        <X aria-hidden className="size-3.5" />
      </button>
    ));

  return (
    <PageShell>
      <Container>
        <nav
          aria-label="Fil d'Ariane"
          className={cn('flex items-center gap-2 pt-6 text-sm text-subtle', occasion && 'max-lg:pt-2')}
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

        {occasion ? (
          <>
            <OccasionHeader occasion={occasion} note={note} />
            <OccasionRibbon categories={categories} currentId={occasion.id} />
          </>
        ) : (
          <div className="pt-5">
            <h1 className="font-heading text-[clamp(2.25rem,4.4vw,3.375rem)] leading-[1.05] font-semibold text-brand-dark">
              Nos Bouquets
            </h1>
            <p className="mt-2.5 text-[17px] text-muted-foreground">{note}</p>
          </div>
        )}

        {unknownOccasion && (
          <div role="status" className="mt-5 flex items-start gap-3 rounded-2xl border border-field bg-surface p-4">
            <Info aria-hidden className="mt-0.5 size-5 shrink-0 text-rose" />
            <p>
              <span className="font-semibold">Cette occasion n&apos;est plus proposée.</span> Voici tous les
              bouquets.{' '}
              <Link href="/categories" className="inline-flex min-h-11 items-center font-medium text-brand-dark underline">
                Voir les occasions
              </Link>
            </p>
          </div>
        )}
        {!online && (
          <div role="status" className="mt-5 flex items-start gap-3 rounded-2xl border border-field bg-surface p-4">
            <WifiOff aria-hidden className="mt-0.5 size-5 shrink-0 text-rose" />
            <p>
              <span className="font-semibold">Pas de connexion.</span> Votre sélection est conservée.
            </p>
          </div>
        )}

        <div className="grid items-start pt-2 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-10 lg:pt-8">
          <aside aria-label="Filtres" className="flex flex-col gap-1.5 max-lg:hidden lg:sticky lg:top-4">
            <FilterFields {...fields} />
          </aside>

          <div className="flex min-w-0 flex-col gap-2 lg:gap-4">
            {/* Sur téléphone : recherche et « Filtres », puis nombre, partage et tri.
                Sur ordinateur : recherche, tri et partage, puis le nombre. */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 lg:gap-y-2.5">
              <label className="flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-full border border-field bg-surface px-4.5 text-subtle focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand lg:order-1">
                <Search aria-hidden className="size-4 shrink-0" />
                <input
                  type="search"
                  value={filters.search}
                  onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
                  placeholder="Rechercher un bouquet…"
                  aria-label="Rechercher un bouquet"
                  className="w-full min-w-0 flex-1 bg-transparent text-[15px] text-foreground outline-none"
                />
              </label>

              <FilterSheet
                activeCount={chips.length}
                total={totalCount}
                loading={loading || isFetching}
                onClear={clearFilters}
              >
                <FilterFields {...fields} />
              </FilterSheet>

              <span aria-hidden className="h-0 basis-full lg:order-4" />

              <span
                id="bouquets-count"
                tabIndex={-1}
                aria-live="polite"
                className="min-w-0 flex-1 text-sm font-medium lg:order-5 lg:flex-none lg:font-normal lg:text-subtle"
              >
                {loading
                  ? 'Chargement…'
                  : totalCount !== undefined &&
                    `${totalCount} bouquet${totalCount > 1 ? 's' : ''}${ORDERING_ENABLED ? ` disponible${totalCount > 1 ? 's' : ''}` : ''}`}
              </span>

              <ShareButton
                className="lg:order-3"
                getUrl={() => window.location.origin + withQuery(basePath, query)}
              />

              <SortSelect
                label="Trier les bouquets"
                value={sortBy}
                options={sortOptions}
                onValueChange={(next) => select((prev) => ({ ...prev, sortBy: next }))}
                className="max-lg:h-11 max-lg:min-w-0 max-lg:gap-1.5 max-lg:border-0 max-lg:bg-transparent max-lg:px-1 max-lg:text-sm lg:order-2"
              />

              {chips.length > 0 && (
                <div className="flex basis-full [scrollbar-width:none] items-center gap-2 max-lg:overflow-x-auto max-lg:py-1 lg:order-6 lg:flex-1 lg:basis-0 lg:flex-wrap">
                  {chipButtons(false)}
                  <button
                    type="button"
                    onClick={clearFilters}
                    className={cn(chipClass, 'px-2 text-sm font-medium text-brand-dark underline')}
                  >
                    Tout effacer
                  </button>
                </div>
              )}
            </div>

            {loading ? (
              <GridSkeleton />
            ) : listFailed ? (
              <ErrorState
                title="Impossible de charger les bouquets"
                message="Une erreur est survenue lors du chargement. Veuillez réessayer."
                onRetry={() => refetch()}
              />
            ) : bouquets.length === 0 && emptyOccasion ? (
              <div className="flex flex-col items-start gap-3 rounded-[18px] bg-soft p-6 lg:p-10">
                <Flower2 aria-hidden className="size-8 text-rose" />
                <h2 className="font-heading text-[28px] leading-tight font-semibold text-brand-dark">
                  Une composition sur mesure
                </h2>
                <p className="max-w-xl text-muted-foreground">
                  Aucun bouquet n&apos;est en ligne pour « {occasion.name} » en ce moment. Nos fleuristes en
                  composent un selon vos envies et votre budget.
                </p>
                <CustomBouquetActions message={customOccasionMessage(occasion.name)} className="mt-1 self-stretch" />
                <Link href="/bouquets" className="inline-flex min-h-11 items-center self-center font-medium text-brand-dark underline sm:self-start">
                  Voir tous les bouquets
                </Link>
              </div>
            ) : bouquets.length === 0 && !ORDERING_ENABLED ? (
              <EmptyState
                title="Aucun bouquet avec ces filtres"
                message="Élargissez la recherche, ou dites à la boutique ce que vous cherchez."
                actionLabel="Voir tous les bouquets"
                actionHref={occasion ? '/bouquets' : undefined}
                onAction={occasion ? undefined : clearFilters}
              >
                {chips.length > 0 && (
                  <div className="flex flex-wrap justify-center gap-2">{chipButtons(true)}</div>
                )}
                <a
                  href={whatsappHref(wanted, shop.phone)}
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
                <div ref={grid} onClickCapture={remember} className={GRID}>
                  {bouquets.map((bouquet, index) => (
                    // La carte repérée au retour ne bouge pas ; l'animation est à l'intérieur
                    <div
                      key={bouquet.id}
                      data-bouquet-id={bouquet.id}
                      className={cn(
                        'rounded-xl outline-offset-2 outline-brand-dark transition-[outline-color] duration-500 motion-reduce:transition-none',
                        highlighted === bouquet.id && 'outline-2',
                      )}
                    >
                      {/* Plays when a card first appears: after a filter or a search,
                          and for the cards "Voir plus" adds, not again for the others. */}
                      <div
                        className="h-full animate-fade-in-up motion-reduce:animate-none"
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
                    </div>
                  ))}
                </div>

                {totalCount !== undefined && totalCount > BOUQUETS_PAGE_SIZE && (
                  <div className="flex flex-col items-center gap-2 text-sm font-medium">
                    {shownCount} sur {totalCount} bouquets
                    <span aria-hidden className="h-1 w-32 overflow-hidden rounded-full bg-border">
                      <span
                        className="block h-full bg-brand"
                        style={{ width: `${(shownCount / totalCount) * 100}%` }}
                      />
                    </span>
                  </div>
                )}

                {isFetchNextPageError ? (
                  <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl border border-field bg-surface p-4">
                    <p>
                      <span className="font-semibold">La suite n&apos;a pas pu être chargée.</span> Les bouquets
                      déjà affichés restent là.
                    </p>
                    <button type="button" onClick={loadNext} className={OUTLINE_BUTTON}>
                      Réessayer
                    </button>
                  </div>
                ) : (
                  hasNextPage && (
                    <LoadMore
                      // A real address for crawlers and visitors without JavaScript
                      href={isUnfiltered ? `${basePath}?page=${lastPage + 1}` : undefined}
                      loading={isFetchingNextPage}
                      onLoad={loadNext}
                    />
                  )
                )}
              </>
            )}
          </div>
        </div>
      </Container>
    </PageShell>
  );
}
