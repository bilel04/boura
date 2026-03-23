import { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { QuickCategories } from '@/components/quick-categories-test';
import { ProductCard } from '@/components/cards/product-card';

// SEO Metadata
export const metadata: Metadata = {
  title: 'Boura - Fleuriste en Ligne Tunisie | Livraison de Bouquets Frais',
  description: 'Commandez vos bouquets de fleurs fraîches en ligne. Boura livre partout en Tunisie avec soin. Roses, pivoines, lys et compositions artisanales pour toutes occasions.',
  keywords: [
    'fleuriste tunisie',
    'bouquet fleurs tunisie',
    'livraison fleurs tunisie',
    'fleurs mariage tunisie',
    'roses tunisie',
    'fleuriste en ligne',
    'commander fleurs',
    'bouquet anniversaire',
    'fleurs saint valentin',
    'boura',
  ],
  authors: [{ name: 'Boura' }],
  creator: 'Boura',
  publisher: 'Boura',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL('https://boura.tn'),
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'fr_TN',
    url: 'https://boura.tn',
    title: 'Boura - Fleuriste en Ligne Tunisie',
    description: 'Commandez vos bouquets de fleurs fraîches en ligne. Livraison rapide partout en Tunisie.',
    siteName: 'Boura',
    images: [
      {
        url: '/og-image.jpg',
        width: 1200,
        height: 630,
        alt: 'Boura - Bouquets de fleurs frais',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Boura - Fleuriste en Ligne Tunisie',
    description: 'Commandez vos bouquets de fleurs fraîches en ligne. Livraison rapide partout en Tunisie.',
    images: ['/og-image.jpg'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  verification: {
    // google: 'your-google-verification-code', // À ajouter
    // yandex: 'your-yandex-verification-code',
  },
};

export default function HomePage() {
  const featuredProducts = [
    {
      id: '1',
      name: 'Élégance',
      description: 'Roses rouges et blanches avec gypsophile délicat et eucalyptus parfumé',
      price: 82.0,
      imageUrl:
        'https://images.unsplash.com/photo-1490750967868-88aa4486c946?w=600&h=600&fit=crop',
      isFeatured: true,
      isAvailable: true,
      slug: 'elegance',
    },
    {
      id: '2',
      name: 'Romance',
      description: "Composition tendre de roses roses et pivoines pour célébrer l'amour",
      price: 95.0,
      imageUrl:
        'https://images.unsplash.com/photo-1518895949257-7621c3c786d7?w=600&h=600&fit=crop',
      isFeatured: false,
      isAvailable: true,
      slug: 'romance',
    },
    {
      id: '3',
      name: 'Soleil',
      description: 'Éclat de tournesols et gerberas jaunes pour apporter joie et lumière',
      price: 68.0,
      imageUrl:
        'https://images.unsplash.com/photo-1597848212624-e215ad8b34f8?w=600&h=600&fit=crop',
      isFeatured: true,
      isAvailable: true,
      slug: 'soleil',
    },
    {
      id: '4',
      name: 'Pureté',
      description: 'Lys blancs élégants et parfumés pour moments solennels',
      price: 78.0,
      imageUrl:
        'https://images.unsplash.com/photo-1524386416438-98b9b2d4b433?w=600&h=600&fit=crop',
      isFeatured: false,
      isAvailable: true,
      slug: 'purete',
    },
    {
      id: '5',
      name: "Jardin d'Été",
      description: 'Mix coloré de fleurs de saison fraîches du jour',
      price: 75.0,
      imageUrl:
        'https://images.unsplash.com/photo-1582794543139-8ac9cb0f7b11?w=600&h=600&fit=crop',
      isFeatured: true,
      isAvailable: true,
      slug: 'jardin-ete',
    },
    {
      id: '6',
      name: 'Tendresse',
      description: 'Pivoines roses délicates et gypsophile blanc',
      price: 88.0,
      imageUrl:
        'https://images.unsplash.com/photo-1587814213271-7a8c8fc217c9?w=600&h=600&fit=crop',
      isFeatured: false,
      isAvailable: true,
      slug: 'tendresse',
    },
  ];

  // JSON-LD Schema pour rich snippets Google
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: 'Boura',
    image: 'https://boura.tn/logo.png',
    '@id': 'https://boura.tn',
    url: 'https://boura.tn',
    telephone: '+216-12-345-678',
    priceRange: '$$',
    address: {
      '@type': 'PostalAddress',
      addressCountry: 'TN',
      addressRegion: 'Tunisie',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: 36.8065,
      longitude: 10.1815,
    },
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
        opens: '09:00',
        closes: '18:00',
      },
    ],
    sameAs: [
      'https://www.facebook.com/boura',
      'https://www.instagram.com/boura',
    ],
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: '4.8',
      reviewCount: '127',
    },
  };

  return (
    <>
      {/* JSON-LD Schema */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Hero Section */}
      <section className="relative h-screen flex items-end justify-center overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage:
              'url(https://images.unsplash.com/photo-1487070183336-b863922373d4?w=1920&h=1080&fit=crop)',
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-[#2d5f3f]/40 to-[#2d5f3f]/70" />
        </div>

        <div className="relative z-10 text-center text-white pb-16 px-4 w-full max-w-4xl">
          <h1
            className="text-4xl md:text-5xl lg:text-6xl font-bold mb-4 md:mb-6 leading-tight"
            style={{ fontFamily: 'Playfair Display, serif' }}
          >
            Offrez de la Beauté
          </h1>
          <p className="text-lg md:text-xl lg:text-2xl mb-8 md:mb-10 font-light">
            Des bouquets artisanaux qui racontent votre histoire
          </p>
          <Link
            href="/bouquets"
            className="inline-flex items-center gap-2 px-8 md:px-12 py-4 bg-white text-[#2d5f3f] rounded-full font-bold text-base md:text-lg transition-all duration-300 hover:scale-105 hover:shadow-2xl"
          >
            Découvrir nos bouquets
            <ArrowRight className="w-5 h-5" />
          </Link>
        </div>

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

      <QuickCategories />

      {/* Featured Products */}
      <section className="py-12 md:py-16 bg-white">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between mb-8 md:mb-12">
            <div>
              <h2
                className="text-3xl md:text-4xl font-bold text-[#2d5f3f] mb-2"
                style={{ fontFamily: 'Playfair Display, serif' }}
              >
                Coups de Cœur
              </h2>
              <p className="text-gray-600 text-sm md:text-base">
                Nos bouquets les plus populaires, composés avec soin
              </p>
            </div>
            <Link
              href="/bouquets"
              className="hidden md:flex items-center gap-1 text-[#2d5f3f] font-semibold hover:gap-2 transition-all"
            >
              Tout voir
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} {...product} />
            ))}
          </div>

          <div className="mt-8 text-center md:hidden">
            <Link
              href="/bouquets"
              className="inline-flex items-center gap-2 text-[#2d5f3f] font-semibold"
            >
              Voir tous les bouquets
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Why Choose Us */}
      <section className="py-12 md:py-16 bg-gray-50">
        <div className="container mx-auto px-4">
          <h2
            className="text-3xl md:text-4xl font-bold text-[#2d5f3f] mb-10 md:mb-12 text-center"
            style={{ fontFamily: 'Playfair Display, serif' }}
          >
            Pourquoi Boura ?
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
            <div className="text-center p-6">
              <div className="w-16 h-16 bg-[#2d5f3f]/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-3xl">🌸</span>
              </div>
              <h3 className="text-xl font-semibold text-[#2d5f3f] mb-2">Fleurs Fraîches</h3>
              <p className="text-gray-600 text-sm">
                Livrées quotidiennement, nos fleurs sont sélectionnées avec soin pour leur
                fraîcheur
              </p>
            </div>

            <div className="text-center p-6">
              <div className="w-16 h-16 bg-[#2d5f3f]/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-3xl">🚚</span>
              </div>
              <h3 className="text-xl font-semibold text-[#2d5f3f] mb-2">Livraison Rapide</h3>
              <p className="text-gray-600 text-sm">
                Partout en Tunisie, livraison soignée dans les délais convenus
              </p>
            </div>

            <div className="text-center p-6">
              <div className="w-16 h-16 bg-[#2d5f3f]/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-3xl">✨</span>
              </div>
              <h3 className="text-xl font-semibold text-[#2d5f3f] mb-2">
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