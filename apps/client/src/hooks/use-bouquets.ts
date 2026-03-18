import { useQuery } from '@tanstack/react-query';
import { get } from '@/lib/api/client';
import { Category } from './use-categories';

export interface BouquetComposition {
  id: string;
  product_id: string;
  quantity: number;
  product: {
    id: string;
    name: string;
    price: number;
    unit: string;
  };
}

export interface Bouquet {
  id: string;
  category_id: string;
  category: Category;
  name: string;
  description: string;
  price: number | null;
  images: string[] | null;
  is_featured: boolean;
  is_available: boolean;
  compositions: BouquetComposition[];
  created_at: string;
  updated_at: string;
}

interface UseBouquetsParams {
  categorySlug?: string;
}

export function useBouquets(params?: UseBouquetsParams) {
  const queryParams = params?.categorySlug
    ? `?category=${params.categorySlug}`
    : '';

  return useQuery({
    queryKey: ['bouquets', params],
    queryFn: () => get<Bouquet[]>(`/bouquets${queryParams}`),
  });
}

export function useFeaturedBouquets() {
  return useQuery({
    queryKey: ['bouquets', 'featured'],
    queryFn: () => get<Bouquet[]>('/bouquets/featured'),
  });
}

export function useBouquet(id: string) {
  return useQuery({
    queryKey: ['bouquet', id],
    queryFn: () => get<Bouquet>(`/bouquets/${id}`),
    enabled: !!id,
  });
}