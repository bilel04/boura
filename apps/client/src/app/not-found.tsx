import { Flower2 } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Container } from '@/components/ui/container';
import { PageShell } from '@/components/ui/page-shell';

export const metadata: Metadata = { title: 'Page introuvable' };

export default function NotFound() {
  return (
    <PageShell className="flex items-center">
      <Container className="animate-fade-in py-20 text-center motion-reduce:animate-none">
        <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-soft text-rose-light">
          <Flower2 aria-hidden className="size-8" />
        </span>
        <h1 className="mt-6 font-heading text-4xl font-semibold text-balance text-brand-dark md:text-5xl">
          Page introuvable
        </h1>
        <p className="mx-auto mt-3 max-w-md text-lg text-muted-foreground">
          Cette page n&apos;existe pas ou n&apos;existe plus. Retrouvez nos bouquets ou revenez à
          l&apos;accueil.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link href="/bouquets">Voir les bouquets</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/">Retour à l&apos;accueil</Link>
          </Button>
        </div>
      </Container>
    </PageShell>
  );
}
