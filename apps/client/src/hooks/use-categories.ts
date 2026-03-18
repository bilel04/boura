import { useQuery } from '@tanstack/react-query';
import { get } from '@/lib/api/client';

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: () => get<Category[]>('/categories'),
  });
}

export function useCategoryBySlug(slug: string) {
  return useQuery({
    queryKey: ['category', slug],
    queryFn: () => get<Category>(`/categories/${slug}`),
    enabled: !!slug,
  });
}