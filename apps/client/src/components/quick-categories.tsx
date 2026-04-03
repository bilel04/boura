'use client';

import Link from 'next/link';
import { useCategories } from '@/hooks/use-categories';

// Mapping émojis par catégorie (optionnel)
const categoryEmojis: Record<string, string> = {
  'mariage': '🌹',
  'anniversaire': '🎂',
  'saint-valentin': '💝',
  'fete-des-meres': '👩',
  'deuil': '🕊️',
  'entreprise': '🏢',
};

export function QuickCategories() {
  const { data: categories, isLoading } = useCategories();

  for(const cat of categories || []) {
    console.log(cat.name, cat.isActive);
  }
  if (isLoading) {
    return (
      <div className="bg-gray-50 py-4 border-b border-gray-200">
        <div className="container mx-auto px-4">
          <div className="flex gap-3 overflow-x-auto">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="h-9 w-32 bg-gray-200 rounded-full animate-pulse flex-shrink-0"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!categories || categories.length === 0) {
    return null;
  }

  return (
    <div className="bg-gray-50 py-4 border-b border-gray-200">
      <div className="container mx-auto px-4">
        {/* Scroll horizontal avec masquage scrollbar */}
        <div
          className="flex gap-3 overflow-x-auto scrollbar-hide"
          style={{
            WebkitOverflowScrolling: 'touch',
            scrollbarWidth: 'none',
            msOverflowStyle: 'none',
          }}
        >
          {categories
            .filter((cat) => cat.isActive)
            .sort((a, b) => a.displayOrder - b.displayOrder)
            .map((category) => {
              const emoji = categoryEmojis[category.slug] || '🌸';
              
              return (
                <Link
                  key={category.id}
                  href={`/bouquets?category=${category.slug}`}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-white border-2 border-gray-200 rounded-full text-gray-900 font-semibold text-sm whitespace-nowrap transition-all duration-200 hover:border-[#2d5f3f] hover:bg-[#2d5f3f] hover:text-white flex-shrink-0"
                >
                  <span className="text-base">{emoji}</span>
                  <span>{category.name}</span>
                </Link>
              );
            })}
        </div>
      </div>

      {/* CSS pour masquer scrollbar */}
      <style jsx>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
      `}</style>
    </div>
  );
}