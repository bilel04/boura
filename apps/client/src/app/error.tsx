'use client';

import { useEffect, useTransition } from 'react';
import { ErrorScreen } from '@/components/errors/error-screen';

// A page failed while rendering: the header and footer stay, the page gets a way out.
export default function Error({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const [busy, startTransition] = useTransition();

  useEffect(() => {
    console.error(error);
  }, [error]);

  // `retry` redemande la page au serveur ; `reset` réafficherait la même erreur
  return <ErrorScreen error={error} busy={busy} onRetry={() => startTransition(() => retry())} />;
}
