import { cn } from '@/lib/utils';
import { Check, Share2 } from 'lucide-react';
import { useEffect, useState } from 'react';

/** Partage l'adresse de la sélection : feuille du téléphone, sinon copie. */
export function ShareButton({ getUrl, className }: { getUrl: () => string; className?: string }) {
  const [copied, setCopied] = useState(false);
  // La copie refusée : l'adresse à copier à la main
  const [manual, setManual] = useState('');

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  const share = async () => {
    const url = getUrl();
    setManual('');
    if (window.matchMedia('(pointer: coarse)').matches && navigator.share) {
      // Un partage annulé n'affiche rien
      await navigator.share({ url, title: document.title }).catch(() => {});
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setManual(url);
    }
  };

  return (
    <div className={className}>
      <button
        type="button"
        onClick={share}
        aria-label="Partager cette sélection"
        className={cn(
          'flex size-11 cursor-pointer items-center justify-center gap-2 rounded-full text-[15px] font-semibold transition-colors lg:h-12 lg:w-36 lg:border lg:border-brand-dark',
          copied ? 'bg-brand-dark text-white' : 'text-brand-dark lg:bg-surface',
        )}
      >
        {copied ? (
          // La coche arrive avec un léger rebond
          <Check
            aria-hidden
            className="size-4.5 ease-[cubic-bezier(.34,1.56,.64,1)] motion-safe:transition-transform motion-safe:duration-300 motion-safe:starting:scale-0"
          />
        ) : (
          <Share2 aria-hidden className="size-4.5" />
        )}
        <span className="hidden lg:inline">{copied ? 'Copié' : 'Partager'}</span>
      </button>

      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-6 z-40 flex justify-center px-4">
        {copied && (
          <span className="flex items-center gap-2 rounded-full bg-foreground px-5 py-3 text-[15px] font-medium text-white">
            <Check aria-hidden className="size-4" />
            Lien copié
          </span>
        )}
      </div>

      {manual && (
        <label className="fixed inset-x-4 bottom-6 z-40 mx-auto flex max-w-md flex-col gap-2 rounded-2xl border border-field bg-surface p-4 text-[15px] shadow-xl">
          Copiez ce lien :
          <input
            readOnly
            autoFocus
            value={manual}
            onFocus={(event) => event.target.select()}
            onBlur={() => setManual('')}
            onKeyDown={(event) => event.key === 'Escape' && setManual('')}
            className="min-h-11 rounded-xl border border-field px-3"
          />
        </label>
      )}
    </div>
  );
}
