'use client';

import { ErrorState } from '@/components/errors/error-state';
import { Container } from '@/components/ui/container';
import { PageShell } from '@/components/ui/page-shell';
import { useCategories } from '@/hooks/use-categories';
import { formatPrice } from '@/lib/format';
import { occasionHref } from '@/lib/occasions';
import { useShopInfo } from '@/hooks/use-shop-info';
import { phoneHref } from '@/lib/site';
import { cn } from '@/lib/utils';
import { ArrowRight, ChevronRight, Flower2, Phone } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

const GRID = 'grid grid-cols-1 gap-6 pt-9 md:grid-cols-2 lg:grid-cols-3';

function GridSkeleton() {
  return (
    <div className={GRID}>
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <div key={i} className="overflow-hidden rounded-[18px] bg-surface">
          <div className="aspect-[4/3] animate-pulse bg-soft" />
          <div className="space-y-3 p-5">
            <div className="h-6 w-1/2 animate-pulse rounded bg-soft" />
            <div className="h-4 w-full animate-pulse rounded bg-soft" />
            <div className="h-4 w-1/4 animate-pulse rounded bg-soft" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CategoriesList() {
  const shop = useShopInfo();
  const { data: categories, isLoading, isError } = useCategories({ fresh: true });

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
          <span aria-current="page" className="text-foreground">
            Catégories
          </span>
        </nav>

        <div className="pt-5">
          <h1 className="font-heading text-[clamp(2.25rem,4.4vw,3.375rem)] leading-[1.05] font-semibold text-brand-dark">
            Nos Catégories
          </h1>
          <p className="mt-3 max-w-[560px] text-[17px] leading-[1.55] text-pretty text-muted-foreground">
            Découvrez notre sélection de bouquets organisés par thèmes. Chaque
            catégorie est soigneusement conçue pour répondre à vos besoins et
            occasions.
          </p>
        </div>

        {isLoading ? (
          <GridSkeleton />
        ) : isError ? (
          <ErrorState
            title="Impossible de charger les catégories"
            message="Une erreur est survenue lors du chargement. Veuillez réessayer."
            onRetry={() => window.location.reload()}
          />
        ) : !categories || categories.length === 0 ? (
          <p className="py-20 text-center text-muted-foreground">
            Aucune catégorie disponible pour le moment
          </p>
        ) : (
          <div className={GRID}>
            {categories.map((category, index) => {
              // The first category opens the grid on a wide card.
              const big = index === 0;

              return (
                <Link
                  key={category.id}
                  href={occasionHref(category)}
                  className={cn(
                    'group flex flex-col overflow-hidden rounded-[18px] bg-surface text-foreground transition-[translate,box-shadow] duration-200 hover:-translate-y-[3px] hover:shadow-xl',
                    big && 'md:col-span-2 md:flex-row',
                  )}
                >
                  <div
                    className={cn(
                      'relative flex aspect-[4/3] items-center justify-center bg-soft text-brand-dark',
                      big && 'md:aspect-auto md:min-h-[320px] md:flex-[1.25]',
                    )}
                  >
                    {category.imageUrl ? (
                      <Image
                        src={category.imageUrl}
                        alt=""
                        fill
                        priority={index < 3}
                        sizes={
                          big
                            ? '(min-width: 1280px) 460px, (min-width: 768px) 55vw, 100vw'
                            : '(min-width: 1280px) 380px, (min-width: 768px) 45vw, 100vw'
                        }
                        className="object-cover"
                      />
                    ) : (
                      <Flower2 aria-hidden className="size-12" />
                    )}
                  </div>

                  <div
                    className={cn(
                      'flex flex-1 flex-col gap-2 px-[22px] pt-5 pb-[22px]',
                      big && 'md:justify-center md:p-8',
                    )}
                  >
                    <h2
                      className={cn(
                        'font-heading text-[23px] font-semibold',
                        big && 'md:text-3xl',
                      )}
                    >
                      {category.name}
                    </h2>
                    {category.description && (
                      <p className="text-[15px] leading-normal text-muted-foreground">
                        {category.description}
                      </p>
                    )}
                    {category.bouquetCount > 0 && (
                      <p className="text-sm text-subtle">
                        {category.bouquetCount} bouquet
                        {category.bouquetCount > 1 ? 's' : ''}
                        {category.minPrice != null &&
                          ` · dès ${formatPrice(category.minPrice)}`}
                      </p>
                    )}
                    <span
                      className={cn(
                        'mt-auto flex items-center gap-1.5 pt-3 text-[15px] font-semibold text-brand-dark',
                        big && 'md:mt-0',
                      )}
                    >
                      Voir
                      <ArrowRight
                        aria-hidden
                        className="size-4 transition-transform duration-200 group-hover:translate-x-[3px]"
                      />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        <div className="mt-18 flex flex-wrap items-center justify-between gap-6 rounded-[22px] bg-soft p-[clamp(1.75rem,4vw,2.75rem)]">
          <div>
            <h2 className="font-heading text-[clamp(1.5rem,2.6vw,2rem)] font-semibold text-balance text-brand-dark">
              Vous ne trouvez pas votre bonheur ?
            </h2>
            <p className="mt-2 leading-normal text-muted-foreground">
              Nos fleuristes composent un bouquet sur mesure selon vos envies
              et votre budget.
            </p>
          </div>
          <a
            href={phoneHref(shop.phone)}
            className="inline-flex items-center gap-2.5 rounded-full bg-brand px-6 py-3.5 text-[15px] font-semibold text-white transition-colors hover:bg-brand-dark"
          >
            <Phone aria-hidden className="size-4" />
            {shop.phone}
          </a>
        </div>
      </Container>
    </PageShell>
  );
}
