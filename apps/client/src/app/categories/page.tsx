'use client';

import { useCategories } from '@/hooks/use-categories';
import { Loader2, Sparkles } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useState, useEffect } from 'react';

export default function CategoriesPage() {
  const { data: categories, isLoading, isError, isFetching } = useCategories();
  const [isVisible, setIsVisible] = useState(false);
  const [showSkeleton, setShowSkeleton] = useState(true);

  useEffect(() => {
    setIsVisible(true);
  }, []);

  // Gérer skeleton au premier chargement
  useEffect(() => {
    if (!isLoading && categories) {
      // Petit délai pour animation fluide
      const timer = setTimeout(() => setShowSkeleton(false), 300);
      return () => clearTimeout(timer);
    }
  }, [isLoading, categories]);

  // Reset skeleton quand rechargement
  useEffect(() => {
    if (isFetching) {
      setShowSkeleton(true);
    }
  }, [isFetching]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white mt-48">
      <div className="container mx-auto px-4 py-8 mt-24">
        {/* Header */}
        <div
          className={`mb-12 text-center transition-all duration-700 ${
            isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'
          }`}
        >
          <div className="inline-flex items-center gap-2 mb-4">
            <Sparkles className="w-6 h-6 text-[#d4af37] animate-pulse" />
            <h1
              className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-[#277475] to-[#1d4f2f] bg-clip-text text-transparent"
              style={{ fontFamily: 'Playfair Display, serif' }}
            >
              Nos Catégories
            </h1>
            <Sparkles className="w-6 h-6 text-[#d4af37] animate-pulse" />
          </div>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Découvrez notre sélection de bouquets organisés par thèmes. 
            Chaque catégorie est soigneusement conçue pour répondre à vos besoins et occasions.
          </p>
        </div>

        {/* Categories Grid ou Skeleton */}
        {isLoading || showSkeleton ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-8">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                style={{ animationDelay: `${i * 100}ms` }}
                className="relative h-80 md:h-96 rounded-2xl overflow-hidden shadow-lg animate-fade-in-scale"
              >
                {/* Skeleton avec shimmer */}
                <div className="absolute inset-0 bg-gradient-to-br from-gray-200 to-gray-300 animate-shimmer"
                     style={{
                       backgroundSize: '200% 100%',
                       backgroundImage: 'linear-gradient(90deg, #e5e7eb 0%, #f3f4f6 50%, #e5e7eb 100%)'
                     }}
                />
                <div className="absolute inset-0 p-6 md:p-8 flex flex-col justify-end">
                  <div className="h-10 bg-white/30 rounded-lg mb-3 w-3/4 animate-pulse-soft" />
                  <div className="h-6 bg-white/20 rounded-lg mb-2 w-full animate-pulse-soft" 
                       style={{ animationDelay: '0.1s' }} />
                  <div className="h-6 bg-white/20 rounded-lg mb-4 w-2/3 animate-pulse-soft"
                       style={{ animationDelay: '0.2s' }} />
                  <div className="h-8 bg-white/10 rounded-lg w-32 animate-pulse-soft"
                       style={{ animationDelay: '0.3s' }} />
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="text-center py-20 animate-fade-in">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-red-600 text-2xl">✕</span>
            </div>
            <p className="text-gray-600">Erreur lors du chargement des catégories</p>
          </div>
        ) : !categories || categories.length === 0 ? (
          <div className="text-center py-20 animate-fade-in">
            <p className="text-gray-600">Aucune catégorie disponible pour le moment</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-8">
            {categories.map((category, index) => (
              <Link
                key={category.id}
                href={`/bouquets?category=${category.name.toLowerCase()}`}
                style={{ animationDelay: `${index * 100}ms` }}
                className="group relative h-90 md:h-120 rounded-2xl overflow-hidden 
                         shadow-lg hover:shadow-2xl transition-all duration-500
                         animate-scale-in hover:-translate-y-2"
              >
                {/* Image Background */}
                <div className="absolute inset-0">
                  {category.imageUrl ? (
                    <Image
                      src={category.imageUrl}  
                      alt={category.name}
                      fill
                      className="object-cover group-hover:scale-110 transition-transform duration-700"
                      priority={index < 2}
                    />
                  ) : (
                    <div className="absolute inset-0 bg-gradient-to-br from-[#277475] to-[#1d4f2f] flex items-center justify-center">
                      <span className="text-8xl animate-float">🌸</span>
                    </div>
                  )}
                </div>

                {/* Gradient Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent 
                              group-hover:from-black/90 transition-all duration-500" />

                {/* Content */}
                <div className="absolute inset-0 p-6 md:p-8 flex flex-col justify-end">
                  {/* Category Name */}
                  <h2
                    className="text-3xl md:text-4xl font-bold text-white mb-3 
                             transform group-hover:translate-x-2 transition-transform duration-300"
                    style={{ fontFamily: 'Playfair Display, serif' }}
                  >
                    {category.name}
                  </h2>

                  {/* Description */}
                  {category.description && (
                    <p className="text-white/90 text-base md:text-lg mb-4 line-clamp-2
                                transform group-hover:translate-x-2 transition-all duration-300 delay-75">
                      {category.description}
                    </p>
                  )}

                  {/* CTA Button */}
                  <div className="flex items-center gap-2 text-[#d4af37] font-semibold
                                transform group-hover:translate-x-2 transition-all duration-300 delay-100">
                    <span>Découvrir</span>
                    <svg
                      className="w-5 h-5 group-hover:translate-x-1 transition-transform duration-300"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M17 8l4 4m0 0l-4 4m4-4H3"
                      />
                    </svg>
                  </div>
                </div>

                {/* Decorative Border on Hover */}
                <div className="absolute inset-0 border-2 border-[#d4af37] opacity-0 
                              group-hover:opacity-100 transition-opacity duration-500 rounded-2xl" />
              </Link>
            ))}
          </div>
        )}

        {/* Loading Indicator si rechargement */}
        {isFetching && !isLoading && (
          <div className="fixed bottom-8 right-8 bg-white rounded-full shadow-lg p-4 animate-scale-in">
            <Loader2 className="w-6 h-6 animate-spin text-[#277475]" />
          </div>
        )}
      </div>
    </div>
  );
}