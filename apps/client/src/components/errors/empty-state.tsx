import { Package, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title?: string;
  message?: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon,
  title = 'Aucun résultat',
  message = 'Nous n\'avons rien trouvé pour le moment.',
  actionLabel,
  actionHref,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-4">
        {icon || <Package className="w-10 h-10 text-gray-400" />}
      </div>
      
      <h3 className="text-xl font-semibold text-gray-900 mb-2">
        {title}
      </h3>
      
      <p className="text-gray-600 mb-6 max-w-md">
        {message}
      </p>
      
      {(actionLabel && (actionHref || onAction)) && (
        actionHref ? (
          <Link href={actionHref}>
            <Button className="bg-[#277475] hover:bg-[#1d4f2f] text-white">
              {actionLabel}
            </Button>
          </Link>
        ) : (
          <Button
            onClick={onAction}
            className="bg-[#277475] hover:bg-[#1d4f2f] text-white"
          >
            {actionLabel}
          </Button>
        )
      )}
    </div>
  );
}

// Variante pour aucun produit
export function NoProductsState() {
  return (
    <EmptyState
      icon={<Package className="w-10 h-10 text-gray-400" />}
      title="Aucun bouquet disponible"
      message="Nous n'avons pas encore de bouquets dans cette catégorie. Revenez bientôt !"
      actionLabel="Voir tous les bouquets"
      actionHref="/bouquets"
    />
  );
}

// Variante pour recherche vide
export function NoSearchResultsState({ searchQuery }: { searchQuery?: string }) {
  return (
    <EmptyState
      icon={<Search className="w-10 h-10 text-gray-400" />}
      title="Aucun résultat"
      message={
        searchQuery
          ? `Aucun bouquet ne correspond à "${searchQuery}". Essayez avec d'autres mots-clés.`
          : 'Aucun bouquet ne correspond à vos critères de recherche.'
      }
      actionLabel="Réinitialiser la recherche"
      actionHref="/bouquets"
    />
  );
}

// Variante pour panier vide
export function EmptyCartState() {
  return (
    <EmptyState
      icon={<Package className="w-10 h-10 text-gray-400" />}
      title="Votre panier est vide"
      message="Ajoutez des bouquets à votre panier pour passer commande."
      actionLabel="Découvrir nos bouquets"
      actionHref="/bouquets"
    />
  );
}