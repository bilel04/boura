import { OccasionArch } from '@/app/occasions/occasion-arch';
import { Button } from '@/components/ui/button';
import { Container } from '@/components/ui/container';
import { PageShell } from '@/components/ui/page-shell';
import { fetchCategories } from '@/lib/api/server';
import { occasionHref } from '@/lib/occasions';
import { SearchX } from 'lucide-react';
import Link from 'next/link';

export default async function OccasionNotFound() {
  // Liste vide ou en panne : la section « Nos occasions » disparaît
  const categories = await fetchCategories().catch(() => []);

  return (
    <PageShell>
      <Container className="py-14 text-center lg:py-20">
        <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-soft text-rose">
          <SearchX aria-hidden className="size-8" />
        </span>
        <h1 className="mt-6 font-heading text-4xl font-semibold text-balance text-brand-dark md:text-5xl">
          Occasion introuvable
        </h1>
        <p className="mx-auto mt-3 max-w-md text-lg text-pretty text-muted-foreground">
          Cette page n&apos;existe pas ou n&apos;existe plus. Choisissez une autre occasion, ou
          retrouvez tous nos bouquets.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button asChild>
            <Link href="/bouquets">Voir les bouquets</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/">Retour à l&apos;accueil</Link>
          </Button>
        </div>

        {categories.length > 0 && (
          <>
            <h2 className="mt-12 font-heading text-2xl font-semibold text-brand-dark">Nos occasions</h2>
            <ul className="mt-5 flex flex-wrap justify-center gap-x-4 gap-y-6">
              {categories.map((category) => (
                <li key={category.id} className="w-[calc(50%-0.5rem)] sm:w-48">
                  <Link href={occasionHref(category)} className="group flex flex-col gap-2.5 font-medium">
                    <OccasionArch
                      imageUrl={category.imageUrl}
                      sizes="(min-width: 640px) 192px, 45vw"
                      className="aspect-[4/5] w-full"
                    />
                    {category.name}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </Container>
    </PageShell>
  );
}
