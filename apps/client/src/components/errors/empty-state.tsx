import { Flower2 } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title?: string;
  message?: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  /** Une seconde action sous la première. */
  children?: React.ReactNode;
}

export function EmptyState({
  icon,
  title = 'Aucun résultat',
  message = "Nous n'avons rien trouvé pour le moment.",
  actionLabel,
  actionHref,
  onAction,
  children,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[18px] bg-soft px-5 py-14 text-center">
      {icon ?? <Flower2 aria-hidden className="size-8 text-rose-light" />}
      <h3 className="font-heading text-xl font-semibold text-foreground">{title}</h3>
      <p className="max-w-md text-muted-foreground">{message}</p>

      {actionLabel && (actionHref || onAction) && (
        <Button
          asChild={Boolean(actionHref)}
          variant="secondary"
          size="sm"
          className="mt-2"
          onClick={onAction}
        >
          {actionHref ? <Link href={actionHref}>{actionLabel}</Link> : actionLabel}
        </Button>
      )}
      {children}
    </div>
  );
}

// Variante pour aucun produit
export function NoProductsState() {
  return (
    <EmptyState
      title="Aucun bouquet disponible"
      message="Nous n'avons pas encore de bouquets dans cette catégorie. Revenez bientôt !"
      actionLabel="Voir tous les bouquets"
      actionHref="/bouquets"
    />
  );
}
