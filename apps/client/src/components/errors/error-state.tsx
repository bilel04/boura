import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  showRetry?: boolean;
}

export function ErrorState({
  title = 'Une erreur est survenue',
  message = 'Impossible de charger les données. Veuillez réessayer.',
  onRetry,
  showRetry = true,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-[18px] bg-soft px-5 py-14 text-center"
    >
      <span className="flex size-14 items-center justify-center rounded-full bg-surface text-danger">
        <AlertCircle aria-hidden className="size-7" />
      </span>
      <h3 className="font-heading text-xl font-semibold text-foreground">{title}</h3>
      <p className="max-w-md text-muted-foreground">{message}</p>

      {showRetry && onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-2">
          <RefreshCw aria-hidden />
          Réessayer
        </Button>
      )}
    </div>
  );
}
