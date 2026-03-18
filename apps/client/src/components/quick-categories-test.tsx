'use client';

import Link from 'next/link';

// Version TEST avec données statiques
// Remplace par quick-categories.tsx une fois l'API connectée

const testCategories = [
  { slug: 'mariage', name: 'Mariage', emoji: '🌹' },
  { slug: 'anniversaire', name: 'Anniversaire', emoji: '🎂' },
  { slug: 'saint-valentin', name: 'Saint-Valentin', emoji: '💝' },
  { slug: 'fete-des-meres', name: 'Fête des Mères', emoji: '👩' },
  { slug: 'deuil', name: 'Deuil', emoji: '🕊️' },
  { slug: 'entreprise', name: 'Entreprise', emoji: '🏢' },
];

export function QuickCategories() {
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
          {testCategories.map((category) => (
            <Link
              key={category.slug}
              href={`/bouquets?category=${category.slug}`}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white border-2 border-gray-200 rounded-full text-gray-900 font-semibold text-sm whitespace-nowrap transition-all duration-200 hover:border-[#2d5f3f] hover:bg-[#2d5f3f] hover:text-white flex-shrink-0"
            >
              <span className="text-base">{category.emoji}</span>
              <span>{category.name}</span>
            </Link>
          ))}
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