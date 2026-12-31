'use client';

import { AlertTriangle, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Container } from '@/components/ui/container';
import { PageShell } from '@/components/ui/page-shell';

// L'adresse d'une relance en cours : si elle échoue, l'écran est recréé et le focus perdu
let retriedPath: string | null = null;

/** Full-page failure: an error nobody planned for. `onRetry` defaults to a reload. */
export function ErrorScreen({
  error,
  onRetry = () => window.location.reload(),
  busy = false,
  children,
}: {
  error?: Error;
  onRetry?: () => void;
  /** Une nouvelle demande est en cours. */
  busy?: boolean;
  /** Sous les boutons : de quoi joindre la boutique. */
  children?: React.ReactNode;
}) {
  const retryRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (retriedPath === window.location.pathname) retryRef.current?.focus();
    retriedPath = null;
  }, []);

  const retry = () => {
    if (busy) return;
    retriedPath = window.location.pathname;
    onRetry();
  };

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
          <Button ref={retryRef} onClick={retry} aria-busy={busy} aria-disabled={busy || undefined}>
            <RefreshCw aria-hidden className={busy ? 'animate-spin motion-reduce:animate-none' : undefined} />
            Réessayer
          </Button>
          <Button asChild variant="secondary">
            <Link href="/">Retour à l&apos;accueil</Link>
          </Button>
        </div>
        {children && <div className="mx-auto mt-10 max-w-5xl">{children}</div>}
      </Container>
    </PageShell>
  );
}
