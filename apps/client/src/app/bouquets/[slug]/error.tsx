'use client';

import { ContactBlock } from '@/components/commerce/contact-block';
import PageError from '@/app/error';
import { ErrorScreen } from '@/components/errors/error-screen';
import { ORDERING_ENABLED } from '@/lib/features';
import { brokenBouquetMessage } from '@/lib/whatsapp-message';
import { useEffect, useTransition } from 'react';

// Le lien direct d'un bouquet pendant une panne : la boutique reste joignable
export default function BouquetError({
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

  if (ORDERING_ENABLED) return <PageError error={error} retry={retry} />;

  return (
    <ErrorScreen error={error} busy={busy} onRetry={() => startTransition(() => retry())}>
      <ContactBlock
        text="Le bouquet ne s'affiche toujours pas ? Contactez la boutique."
        message={brokenBouquetMessage}
      />
    </ErrorScreen>
  );
}
