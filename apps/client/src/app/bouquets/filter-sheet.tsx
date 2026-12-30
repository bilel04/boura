import { cn } from '@/lib/utils';
import { SlidersHorizontal, X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useEffect, useState } from 'react';

// Au-delà, la colonne de filtres reprend (`lg`)
const COLUMN = '(min-width: 1024px)';

/** Les filtres sur téléphone, dans un panneau en bas de l'écran. */
export function FilterSheet({
  activeCount,
  // Inconnu tant que la liste n'a pas répondu
  total,
  loading,
  onClear,
  children,
}: {
  activeCount: number;
  total?: number;
  loading: boolean;
  onClear: () => void;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // Pendant le calcul, l'ancien nombre reste
  const [shown, setShown] = useState(total);
  if (!loading && total !== shown) setShown(total);

  useEffect(() => {
    const column = window.matchMedia(COLUMN);
    const close = () => column.matches && setOpen(false);
    column.addEventListener('change', close);
    return () => column.removeEventListener('change', close);
  }, []);

  const none = shown === 0 && !loading;

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        className={cn(
          'flex h-12 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-4.5 font-medium lg:hidden',
          activeCount > 0 ? 'border-brand-dark bg-brand-dark text-white' : 'border-field bg-surface',
        )}
      >
        <SlidersHorizontal aria-hidden className="size-4" />
        Filtres
        {activeCount > 0 && (
          <span className="flex size-5 items-center justify-center rounded-full bg-white text-xs font-semibold text-brand-dark">
            <span className="sr-only">Filtres actifs : </span>
            {activeCount}
          </span>
        )}
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 animate-fade-in bg-foreground/60 motion-reduce:animate-none" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 flex h-[90dvh] flex-col rounded-t-3xl bg-background data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom motion-reduce:animate-none!"
        >
          <div className="flex items-center justify-between px-5 pt-4 pb-2">
            <Dialog.Title className="font-heading text-[28px] font-semibold text-brand-dark">Filtres</Dialog.Title>
            <Dialog.Close
              aria-label="Fermer"
              className="-mr-2 flex size-11 cursor-pointer items-center justify-center rounded-full text-brand-dark"
            >
              <X aria-hidden className="size-6" />
            </Dialog.Close>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-2 pb-4">{children}</div>

          <div className="flex flex-col gap-2 bg-surface px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgb(0_0_0/0.08)]">
            {none && (
              <p role="status" className="text-center text-sm text-subtle">
                Aucun bouquet avec ces filtres
              </p>
            )}
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={onClear}
                className="min-h-11 shrink-0 cursor-pointer text-[15px] font-medium text-brand-dark underline"
              >
                Tout effacer
              </button>
              <Dialog.Close
                aria-busy={loading}
                className="h-13 min-w-0 flex-1 cursor-pointer rounded-full bg-brand px-4 text-[15px] font-semibold text-white"
              >
                {none
                  ? 'Fermer les filtres'
                  : shown === undefined
                    ? 'Voir les bouquets'
                    : `Voir ${shown} bouquet${shown > 1 ? 's' : ''}`}
              </Dialog.Close>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
