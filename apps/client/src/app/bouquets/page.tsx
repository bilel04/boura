"use client";

import { ProductCard } from "@/components/cards/product-card";
import { useBouquets } from "@/hooks/use-bouquets";
import { useCategories } from "@/hooks/use-categories";
import { transformBouquetsToCards } from "@/lib/api/transform-utils";
import { MAX_BOUQUET_PRICE } from "@/lib/constants";
import { Loader2, Search, SlidersHorizontal, Sparkles, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";

interface CategoryOption {
  id: string;
  label: string;
}

interface BouquetsFilters {
  search: string;
  categories: string[];
  minPrice: number;
  maxPrice: number;
  sortBy: "price_asc" | "price_desc" | "name_asc" | "name_desc" | "newest";
}

const SORT_OPTIONS = [
  { value: "newest", label: "Plus récents" },
  { value: "price_asc", label: "Prix croissant" },
  { value: "price_desc", label: "Prix décroissant" },
  { value: "name_asc", label: "Nom A-Z" },
  { value: "name_desc", label: "Nom Z-A" },
];

export default function BouquetsPage() {
  return (
    <Suspense>
      <BouquetsContent />
    </Suspense>
  );
}

function BouquetsContent() {
  const [showFilters, setShowFilters] = useState(false);

  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [isVisible, setIsVisible] = useState(false);

  const searchParams = useSearchParams();
  const categoryFromUrl = searchParams.get("category");

  useEffect(() => {
    if (categoryFromUrl && categories.length > 0) {
      const category = categories.find(
        (cat) => cat.label.toLowerCase() === categoryFromUrl.toLowerCase(),
      );
      if (category) {
        setFilters((prev) => ({ ...prev, categories: [category.id] }));
      }
    }
  }, [categoryFromUrl, categories]);

  const [filters, setFilters] = useState<BouquetsFilters>({
    search: "",
    categories: [],
    minPrice: 0,
    maxPrice: MAX_BOUQUET_PRICE,
    sortBy: "newest",
  });

  const { data: categoriesData } = useCategories();

  useEffect(() => {
    if (categoriesData) {
      setCategories(
        categoriesData.map((cat) => ({
          id: cat.id,
          label: cat.name,
        })),
      );
    }
  }, [categoriesData]);

  // Animation d'entrée
  useEffect(() => {
    setIsVisible(true);
  }, []);

  const [debouncedSearch, setDebouncedSearch] = useState(filters.search);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(filters.search);
    }, MAX_BOUQUET_PRICE);

    return () => clearTimeout(timer);
  }, [filters.search]);

  const observerTarget = useRef<HTMLDivElement>(null);
  // Infinite Query
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    isError,
  } = useBouquets({
    search: debouncedSearch,
    categories: filters.categories,
    minPrice: filters.minPrice,
    maxPrice: filters.maxPrice,
    sortBy: filters.sortBy,
  });

  // Intersection Observer
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { threshold: 0.5 },
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }

    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  // Handlers
  const handleSearchChange = useCallback((value: string) => {
    setFilters((prev) => ({ ...prev, search: value }));
  }, []);

  const handleCategoryToggle = useCallback((categoryId: string) => {
    setFilters((prev) => ({
      ...prev,
      categories: prev.categories.includes(categoryId)
        ? prev.categories.filter((id) => id !== categoryId)
        : [...prev.categories, categoryId],
    }));
  }, []);

  const handlePriceChange = useCallback((min: number, max: number) => {
    setFilters((prev) => ({ ...prev, minPrice: min, maxPrice: max }));
  }, []);

  const handleSortChange = useCallback((sortBy: BouquetsFilters["sortBy"]) => {
    setFilters((prev) => ({ ...prev, sortBy }));
  }, []);

  const clearFilters = useCallback(() => {
    setFilters({
      search: "",
      categories: [],
      minPrice: 0,
      maxPrice: MAX_BOUQUET_PRICE,
      sortBy: "newest",
    });
  }, []);

  // Compter filtres actifs
  const activeFiltersCount =
    (filters.categories.length > 0 ? 1 : 0) +
    (filters.minPrice > 0 || filters.maxPrice < MAX_BOUQUET_PRICE ? 1 : 0);

  // Toutes les pages de bouquets
  const allBouquets =
    data?.pages.flatMap((page) => transformBouquetsToCards(page.data)) || [];
  const totalCount = data?.pages[0]?.pagination.total || 0;

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white mt-48 transition-colors duration-MAX_BOUQUET_PRICE">
      <div className="container mx-auto px-4 py-8 mt-24">
        {/* Header avec animation */}
        <div
          className={`mb-8 text-center transition-all duration-700 ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-4"
          }`}
        >
          <div className="inline-flex items-center gap-2 mb-4">
            <Sparkles className="w-6 h-6 text-[#d4af37] animate-pulse" />
            <h1
              className="text-4xl font-bold bg-gradient-to-r from-[#277475] to-[#1d4f2f] bg-clip-text text-transparent"
              style={{ fontFamily: "Playfair Display, serif" }}
            >
              Nos Bouquets
            </h1>
            <Sparkles className="w-6 h-6 text-[#d4af37] animate-pulse" />
          </div>
          <p className="text-gray-600 flex items-center justify-center gap-2">
            <span className="inline-block w-2 h-2 bg-[#277475] rounded-full animate-pulse"></span>
            {totalCount} bouquet{totalCount > 1 ? "s" : ""} disponible
            {totalCount > 1 ? "s" : ""}
          </p>
        </div>

        {/* Barre Recherche + Filtres avec animation */}
        <div
          className={`mb-6 flex flex-col sm:flex-row gap-3 transition-all duration-MAX_BOUQUET_PRICE delay-100 ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          }`}
        >
          {/* Recherche avec effet focus */}
          <div className="flex-1 relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 group-focus-within:text-[#277475] transition-colors" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Rechercher un bouquet..."
              className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg 
                       focus:ring-2 focus:ring-[#277475] focus:border-transparent 
                       transition-all duration-300 hover:border-gray-400
                       shadow-sm hover:shadow-md"
            />
          </div>

          {/* Boutons avec animation hover */}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              className="flex items-center gap-2 px-4 py-3 border border-gray-300 rounded-lg 
                       hover:bg-gray-50 transition-all duration-300 relative
                       hover:shadow-md hover:-translate-y-0.5 active:translate-y-0"
            >
              <SlidersHorizontal className="w-5 h-5" />
              <span className="hidden sm:inline cursor-pointer">Filtres</span>
              {activeFiltersCount > 0 && (
                <span
                  className="absolute -top-2 -right-2 w-6 h-6 bg-[#277475] text-white text-xs rounded-full 
                               flex items-center justify-center animate-bounce
                               shadow-lg hover:shadow-xl transition-shadow cursor-pointer"
                >
                  {activeFiltersCount}
                </span>
              )}
            </button>

            <select
              value={filters.sortBy}
              onChange={(e) =>
                handleSortChange(e.target.value as BouquetsFilters["sortBy"])
              }
              className="px-4 py-3 border border-gray-300 rounded-lg 
                       focus:ring-2 focus:ring-[#277475] focus:border-transparent
                       transition-all duration-300 hover:border-gray-400
                       shadow-sm hover:shadow-md cursor-pointer"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Panel Filtres avec slide animation */}
        <div
          className={`mb-6 overflow-hidden transition-all duration-MAX_BOUQUET_PRICE ${
            showFilters ? "max-h-[600px] opacity-100" : "max-h-0 opacity-0"
          }`}
        >
          <div className="bg-white rounded-lg shadow-lg p-6 border border-gray-200 transform transition-transform duration-300">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2 cursor-pointer">
                <SlidersHorizontal className="w-5 h-5 text-[#277475]" />
                Filtres
              </h3>
              <div className="flex items-center gap-2">
                {activeFiltersCount > 0 && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="text-sm text-gray-600 hover:text-[#277475] transition-colors duration-200
                             hover:underline cursor-pointer"
                  >
                    Tout effacer
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowFilters(false)}
                  className="p-1 hover:bg-gray-100 rounded transition-all duration-200
                           hover:rotate-90 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="space-y-6">
              {/* Catégories avec animation stagger */}
              <div>
                <h4 className="text-sm font-medium text-gray-900 mb-3">
                  Catégories
                </h4>
                <div className="flex flex-wrap gap-2">
                  {categories.map((category, index) => (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => handleCategoryToggle(category.id)}
                      style={{ animationDelay: `${index * 50}ms` }}
                      className={`px-4 py-2 rounded-full text-sm font-medium 
                               transition-all duration-300 transform
                               hover:scale-105 active:scale-95
                               animate-fade-in cursor-pointer
                               ${
                                 filters.categories.includes(category.id)
                                   ? "bg-gradient-to-r from-[#277475] to-[#1d4f2f] text-white shadow-lg"
                                   : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                               }`}
                    >
                      {category.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Prix avec slider animé */}
              <div>
                <h4 className="text-sm font-medium text-gray-900 mb-3">
                  Prix (TND)
                </h4>
                <div className="flex items-center gap-4">
                  <input
                    type="number"
                    value={filters.minPrice}
                    onChange={(e) =>
                      handlePriceChange(
                        Number(e.target.value),
                        filters.maxPrice,
                      )
                    }
                    min="0"
                    className="w-24 px-3 py-2 border border-gray-300 rounded-lg
                             focus:ring-2 focus:ring-[#277475] focus:border-transparent
                             transition-all duration-200"
                    placeholder="Min"
                  />
                  <div className="flex-1 h-px bg-gray-300"></div>
                  <input
                    type="number"
                    value={filters.maxPrice}
                    onChange={(e) =>
                      handlePriceChange(
                        filters.minPrice,
                        Number(e.target.value),
                      )
                    }
                    min="0"
                    className="w-24 px-3 py-2 border border-gray-300 rounded-lg
                             focus:ring-2 focus:ring-[#277475] focus:border-transparent
                             transition-all duration-200"
                    placeholder="Max"
                  />
                </div>
                <input
                  type="range"
                  min="0"
                  max="MAX_BOUQUET_PRICE"
                  step="10"
                  value={filters.maxPrice}
                  onChange={(e) =>
                    handlePriceChange(filters.minPrice, Number(e.target.value))
                  }
                  className="w-full mt-3 accent-[#277475] cursor-pointer"
                />
                <div className="flex justify-between text-xs text-gray-MAX_BOUQUET_PRICE mt-1">
                  <span>{filters.minPrice} TND</span>
                  <span>{filters.maxPrice} TND</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Grille Bouquets avec animations */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="w-12 h-12 animate-spin text-[#277475] mb-4" />
            <p className="text-gray-600 animate-pulse">
              Chargement des bouquets...
            </p>
          </div>
        ) : isError ? (
          <div className="text-center py-20 animate-fade-in">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <X className="w-8 h-8 text-red-600" />
            </div>
            <p className="text-gray-600">
              Erreur lors du chargement des bouquets
            </p>
          </div>
        ) : allBouquets.length === 0 ? (
          <div className="text-center py-20 animate-fade-in">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Search className="w-8 h-8 text-gray-400" />
            </div>
            <p className="text-gray-600 mb-4">Aucun bouquet trouvé</p>
            <button
              type="button"
              onClick={clearFilters}
              className="text-[#277475] hover:underline transition-all duration-200
                       hover:scale-105 inline-flex items-center gap-2"
            >
              <X className="w-4 h-4" />
              Réinitialiser les filtres
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {allBouquets.map((bouquet, index) => (
                <div
                  key={bouquet.id}
                  style={{ animationDelay: `${index * 50}ms` }}
                  className="animate-fade-in-up"
                >
                  <ProductCard {...bouquet} />
                </div>
              ))}
            </div>

            {/* Intersection Observer Target */}
            <div
              ref={observerTarget}
              className="h-20 flex items-center justify-center mt-8"
            >
              {isFetchingNextPage && (
                <div className="flex flex-col items-center gap-2 animate-fade-in">
                  <Loader2 className="w-6 h-6 animate-spin text-[#277475]" />
                  <span className="text-sm text-gray-MAX_BOUQUET_PRICE">Chargement...</span>
                </div>
              )}
              {!hasNextPage && allBouquets.length > 0 && (
                <div className="flex flex-col items-center gap-2 animate-fade-in">
                  <div className="w-12 h-px bg-gradient-to-r from-transparent via-gray-300 to-transparent"></div>
                  <p className="text-sm text-gray-MAX_BOUQUET_PRICE flex items-center gap-2">
                    Vous avez tout vu !
                    <span className="animate-bounce inline-block">🌸</span>
                  </p>
                  <div className="w-12 h-px bg-gradient-to-r from-transparent via-gray-300 to-transparent"></div>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* CSS Animations */}
      {/* <style jsx global>{`
        @keyframes fade-in {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes fade-in-up {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .animate-fade-in {
          animation: fade-in 0.5s ease-out forwards;
        }

        .animate-fade-in-up {
          animation: fade-in-up 0.6s ease-out forwards;
          opacity: 0;
        }
      `}</style> */}
    </div>
  );
}
