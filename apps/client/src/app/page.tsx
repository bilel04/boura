"use client";

import { ProductCard } from "@/components/cards/product-card";
import { NoProductsState } from "@/components/errors/empty-state";
import { ErrorState } from "@/components/errors/error-state";
import { ProductGridSkeleton } from "@/components/loading/product-card-skeleton";
import { QuickCategories } from "@/components/quick-categories";
import { useFeaturedBouquets } from "@/hooks/use-bouquets";
import { transformBouquetsToCards } from "@/lib/api/transform-utils";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

export default function HomePage() {
  // Simulation des états (à remplacer par React Query plus tard)
  /* const isLoading = false;
  const isError = false; */
  const { data: bouquets, isLoading, isError } = useFeaturedBouquets();
  const featuredProducts = bouquets ? transformBouquetsToCards(bouquets) : [];

  // JSON-LD Schema pour rich snippets Google
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: "Boura",
    image: "https://boura.tn/logo.png",
    "@id": "https://boura.tn",
    url: "https://boura.tn",
    telephone: "+216-12-345-678",
    priceRange: "$$",
    address: {
      "@type": "PostalAddress",
      addressCountry: "TN",
      addressRegion: "Tunisie",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: 36.8065,
      longitude: 10.1815,
    },
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: [
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday",
          "Saturday",
        ],
        opens: "09:00",
        closes: "18:00",
      },
    ],
    sameAs: [
      "https://www.facebook.com/EntretienJardinVentePlanteDecor",
      "https://www.instagram.com/boura_by_cha",
    ],
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: "4.8",
      reviewCount: "127",
    },
  };

  return (
    <>
      {/* JSON-LD Schema */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Hero Section - Full Screen */}
      <section className="relative h-screen flex items-end justify-center overflow-hidden">
        {/* Background Image avec gradient overlay */}
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage:
              "url(https://images.unsplash.com/photo-1487070183336-b863922373d4?w=1920&h=1080&fit=crop)",
          }}
        >
          {/* Gradient overlay - Plus sombre en bas */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-[#277475]/40 to-[#277475]/70" />
        </div>

        {/* Hero Content */}
        <div className="relative z-10 text-center text-white pb-16 px-4 w-full max-w-4xl">
          <h1
            className="text-4xl md:text-5xl lg:text-6xl font-bold mb-4 md:mb-6 leading-tight"
            style={{ fontFamily: "Playfair Display, serif" }}
          >
            Offrez de la Beauté
          </h1>
          <p className="text-lg md:text-xl lg:text-2xl mb-8 md:mb-10 font-light">
            Des bouquets artisanaux qui racontent votre histoire
          </p>
          <Link
            href="/bouquets"
            className="inline-flex items-center gap-2 px-8 md:px-12 py-4 bg-white text-[#277475] rounded-full font-bold text-base md:text-lg transition-all duration-300 hover:scale-105 hover:shadow-2xl"
          >
            Découvrir nos bouquets
            <ArrowRight className="w-5 h-5" />
          </Link>
        </div>

        {/* Scroll Indicator */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 text-white text-sm animate-bounce">
          <div className="flex flex-col items-center gap-2">
            <span className="hidden md:block">Défiler</span>
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M12 5v14M19 12l-7 7-7-7" />
            </svg>
          </div>
        </div>
      </section>

      {/* Quick Categories */}
      <QuickCategories />

      {/* Featured Products Section */}
      <section className="py-12 md:py-16 bg-white">
        <div className="container mx-auto px-4">
          {/* Section Header */}
          <div className="flex items-center justify-between mb-8 md:mb-12">
            <div>
              <h2
                className="text-3xl md:text-4xl font-bold text-[#277475] mb-2"
                style={{ fontFamily: "Playfair Display, serif" }}
              >
                Coups de Cœur
              </h2>
              <p className="text-gray-600 text-sm md:text-base">
                Nos bouquets les plus populaires, composés avec soin
              </p>
            </div>
            {!isLoading && !isError && featuredProducts.length > 0 && (
              <Link
                href="/bouquets"
                className="hidden md:flex items-center gap-1 text-[#277475] font-semibold hover:gap-2 transition-all"
              >
                Tout voir
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>

          {/* Loading State */}
          {isLoading && <ProductGridSkeleton count={6} />}

          {/* Error State */}
          {isError && !isLoading && (
            <ErrorState
              title="Impossible de charger les bouquets"
              message="Une erreur est survenue lors du chargement. Veuillez réessayer."
              onRetry={() => window.location.reload()}
            />
          )}

          {/* Empty State */}
          {!isLoading && !isError && featuredProducts.length === 0 && (
            <NoProductsState />
          )}

          {/* Success State - Products Grid */}
          {!isLoading && !isError && featuredProducts.length > 0 && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
                {featuredProducts.map((product) => (
                  <ProductCard key={product.id} {...product} />
                ))}
              </div>

              {/* View All - Mobile */}
              <div className="mt-8 text-center md:hidden">
                <Link
                  href="/bouquets"
                  className="inline-flex items-center gap-2 text-[#277475] font-semibold"
                >
                  Voir tous les bouquets
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Why Choose Us Section */}
      <section className="py-12 md:py-16 bg-gray-50">
        <div className="container mx-auto px-4">
          <h2
            className="text-3xl md:text-4xl font-bold text-[#277475] mb-10 md:mb-12 text-center"
            style={{ fontFamily: "Playfair Display, serif" }}
          >
            Pourquoi Boura ?
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
            {/* Feature 1 */}
            <div className="text-center p-6">
              <div className="w-16 h-16 bg-[#277475]/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-3xl">🌸</span>
              </div>
              <h3 className="text-xl font-semibold text-[#277475] mb-2">
                Fleurs Fraîches
              </h3>
              <p className="text-gray-600 text-sm">
                Livrées quotidiennement, nos fleurs sont sélectionnées avec soin
                pour leur fraîcheur
              </p>
            </div>

            {/* Feature 2 */}
            <div className="text-center p-6">
              <div className="w-16 h-16 bg-[#277475]/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-3xl">🚚</span>
              </div>
              <h3 className="text-xl font-semibold text-[#277475] mb-2">
                Livraison Rapide
              </h3>
              <p className="text-gray-600 text-sm">
                Partout en Tunisie, livraison soignée dans les délais convenus
              </p>
            </div>

            {/* Feature 3 */}
            <div className="text-center p-6">
              <div className="w-16 h-16 bg-[#277475]/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-3xl">✨</span>
              </div>
              <h3 className="text-xl font-semibold text-[#277475] mb-2">
                Création Artisanale
              </h3>
              <p className="text-gray-600 text-sm">
                Chaque bouquet est unique, composé à la main par nos fleuristes
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
