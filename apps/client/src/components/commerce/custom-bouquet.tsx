'use client';

import { useShopInfo } from '@/hooks/use-shop-info';
import { phoneHref, whatsappHref } from '@/lib/site';
import { cn } from '@/lib/utils';
import { MessageCircle, Phone } from 'lucide-react';

const BUTTON =
  'inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full px-6 text-[15px] font-semibold transition-colors';

/** WhatsApp (en vitrine seulement) et l'appel, pour une composition à demander. */
export function CustomBouquetActions({ message, className }: { message?: string; className?: string }) {
  const shop = useShopInfo();

  return (
    <div className={cn('flex flex-col gap-2.5 sm:flex-row sm:flex-wrap', className)}>
      {message && (
        <a
          href={whatsappHref(message, shop.phone)}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(BUTTON, 'bg-brand text-white hover:bg-brand-dark')}
        >
          <MessageCircle aria-hidden className="size-4" />
          Écrire sur WhatsApp
        </a>
      )}
      <a
        href={phoneHref(shop.phone)}
        className={cn(
          BUTTON,
          message
            ? 'border border-brand-dark bg-surface text-brand-dark hover:bg-soft'
            : 'bg-brand text-white hover:bg-brand-dark',
        )}
      >
        <Phone aria-hidden className="size-4" />
        {shop.phone}
      </a>
    </div>
  );
}
