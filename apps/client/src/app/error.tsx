'use client';

import { useEffect } from 'react';
import { ErrorScreen } from '@/components/errors/error-screen';

// A page failed while rendering: the header and footer stay, the page gets a way out.
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return <ErrorScreen error={error} onRetry={reset} />;
}
