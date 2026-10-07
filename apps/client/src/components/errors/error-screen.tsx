'use client';

import { AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Container } from '@/components/ui/container';
import { PageShell } from '@/components/ui/page-shell';

/** Full-page failure: an error nobody planned for. `onRetry` defaults to a reload. */
export function ErrorScreen({
  error,
  onRetry = () => window.location.reload(),
}: {
  error?: Error;
  onRetry?: () => void;
}) {
  return (
    <PageShell className="flex items-center">
      <Container className="animate-fade-in py-20 text-center motion-reduce:animate-none">
        <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-soft text-danger">
          <AlertTriangle aria-hidden className="size-8" />
        </span>
        <h1 className="mt-6 font-heading text-4xl font-semibold text-balance text-brand-dark">
          Une erreur est survenue
        </h1>
        <p className="mx-auto mt-3 max-w-md text-lg text-muted-foreground">
          Nous sommes désolés pour la gêne occasionnée. Réessayez, ou revenez à l&apos;accueil.
        </p>
        {process.env.NODE_ENV === 'development' && error && (
          <p className="mx-auto mt-6 max-w-lg rounded-xl bg-surface p-4 text-left font-mono text-sm text-danger">
            {error.message}
          </p>
        )}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button onClick={onRetry}>Réessayer</Button>
          <Button asChild variant="secondary">
            <Link href="/">Retour à l&apos;accueil</Link>
          </Button>
        </div>
      </Container>
    </PageShell>
  );
}
