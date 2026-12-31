'use client';

import { OccasionArch } from '@/app/occasions/occasion-arch';
import { occasionSummary } from '@/app/occasions/occasion-header';
import { CustomBouquetActions } from '@/components/commerce/custom-bouquet';
import { ErrorState } from '@/components/errors/error-state';
import { Button } from '@/components/ui/button';
import { Container } from '@/components/ui/container';
import { PageShell } from '@/components/ui/page-shell';
import { useCategories } from '@/hooks/use-categories';
import { ORDERING_ENABLED } from '@/lib/features';
import { occasionHref } from '@/lib/occasions';
import { ORDER_MESSAGE } from '@/lib/whatsapp-message';
import { cn } from '@/lib/utils';
import { ArrowRight, ChevronRight } from 'lucide-react';
import Link from 'next/link';

const GRID = 'flex flex-col gap-7 pt-9 lg:grid lg:grid-cols-3 lg:items-start lg:gap-x-8 lg:gap-y-12';
// La première occasion, en grand
const BIG = 'flex flex-col gap-4 lg:col-span-2 lg:flex-row lg:items-center lg:gap-9';
const ROW = 'flex items-center gap-4.5 lg:flex-col lg:items-stretch';
const BIG_ARCH = 'aspect-square w-full lg:aspect-[4/5] lg:w-[46%]';
const ROW_ARCH = 'aspect-[4/5] w-31 lg:aspect-[1/1] lg:w-full';

function GridSkeleton() {
  return (
    <div className={GRID}>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className={i === 0 ? BIG : ROW}>
          <div className={cn('arch animate-pulse bg-soft', i === 0 ? BIG_ARCH : ROW_ARCH)} />
          <div className="flex-1 space-y-3">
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
  const { data: categories, isLoading, isError, refetch } = useCategories({ fresh: true });
  const allBouquets = (
    <Link href="/bouquets" className="inline-flex min-h-11 items-center font-medium text-brand-dark underline">
      Voir tous les bouquets
    </Link>
  );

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
        ) : isError && !categories ? (
          <div className="flex flex-col items-center gap-2 pt-9">
            <div className="w-full">
              <ErrorState
                title="Impossible de charger les catégories"
                message="Une erreur est survenue lors du chargement. Veuillez réessayer."
                onRetry={() => refetch()}
              />
            </div>
            {allBouquets}
          </div>
        ) : !categories || categories.length === 0 ? (
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <p className="text-muted-foreground">Aucune catégorie disponible pour le moment</p>
            <Button asChild>
              <Link href="/bouquets">Voir tous les bouquets</Link>
            </Button>
          </div>
        ) : (
          <div className={GRID}>
            {categories.map((category, index) => {
              const big = index === 0;
              const summary = occasionSummary(category);

              return (
                <Link
                  key={category.id}
                  href={occasionHref(category)}
                  className={cn('group text-foreground', big ? BIG : ROW)}
                >
                  <OccasionArch
                    imageUrl={category.imageUrl}
                    priority={index < 3}
                    sizes={
                      big
                        ? '(min-width: 1024px) 380px, 100vw'
                        : '(min-width: 1024px) 380px, 124px'
                    }
                    className={big ? BIG_ARCH : ROW_ARCH}
                  />

                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <h2
                      className={cn(
                        'font-heading font-semibold wrap-break-word text-brand-dark',
                        big ? 'text-3xl lg:text-[40px]' : 'text-[23px]',
                      )}
                    >
                      {category.name}
                    </h2>
                    {category.description && (
                      <p className="text-[15px] leading-normal text-muted-foreground">
                        {category.description}
                      </p>
                    )}
                    {summary ? (
                      <p className="text-sm font-semibold">{summary}</p>
                    ) : (
                      <p className="text-sm font-medium text-rose">Composition sur mesure</p>
                    )}
                    <span className="flex min-h-9 items-center gap-1.5 text-[15px] font-semibold text-brand-dark">
                      Voir
                      <ArrowRight
                        aria-hidden
                        className="size-4 transition-transform duration-200 group-hover:translate-x-[3px] motion-reduce:transition-none"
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
          <CustomBouquetActions message={ORDERING_ENABLED ? undefined : ORDER_MESSAGE} />
        </div>
      </Container>
    </PageShell>
  );
}
