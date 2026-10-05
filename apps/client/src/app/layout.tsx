import { Playfair_Display, Inter } from "next/font/google";
import "./globals.css";
import { QueryProvider } from "@/lib/providers/query-provider";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { CartProvider } from "@/contexts/cart";
import { ToastProvider } from "@/contexts/toast";
import { ErrorBoundary } from "@/components/errors/error-boundary";
import { Metadata, Viewport } from "next";
import { CookieConsentManager } from "@/components/cookies/cookie-consent-manager";
import { ORDERING_ENABLED } from "@/lib/features";

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const DESCRIPTION = ORDERING_ENABLED
  ? "Commandez vos bouquets de fleurs fraîches en ligne. Boura livre partout en Tunisie avec soin. Roses, pivoines, lys et compositions artisanales pour toutes occasions."
  : "Découvrez les bouquets de fleurs fraîches de Boura, composés à la main à Djerba. Roses, pivoines, lys et compositions artisanales pour toutes occasions. Commande par téléphone ou WhatsApp.";

const SHORT_DESCRIPTION = ORDERING_ENABLED
  ? "Commandez vos bouquets de fleurs fraîches en ligne avec livraison rapide partout en Tunisie."
  : "Bouquets de fleurs fraîches composés à la main à Djerba. Commande par téléphone ou WhatsApp.";

// Metadata globale pour toute l'application
export const metadata: Metadata = {
  metadataBase: new URL("https://boura.tn"),

  // Title configuration
  title: {
    default: "Boura - Fleuriste en Ligne Tunisie | Livraison de Bouquets Frais",
    template: "%s | Boura",
  },

  // Description
  description: DESCRIPTION,

  // Keywords
  keywords: [
    "fleuriste tunisie",
    "bouquet fleurs tunisie",
    "livraison fleurs tunisie",
    "fleurs mariage tunisie",
    "roses tunisie",
    "fleuriste en ligne",
    "commander fleurs",
    "bouquet anniversaire",
    "fleurs saint valentin",
    "boura",
  ],

  // Application info
  applicationName: "Boura",
  authors: [{ name: "Boura", url: "https://boura.tn" }],
  generator: "Next.js",
  creator: "Boura",
  publisher: "Boura",

  // Format detection
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },

  // Referrer
  referrer: "origin-when-cross-origin",

  // Robots
  robots: {
    index: true,
    follow: true,
    nocache: false,
    googleBot: {
      index: true,
      follow: true,
      noimageindex: false,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },

  // Icons & Favicons
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },

  // PWA Manifest
  manifest: "/site.webmanifest",

  // Theme Color

  // Open Graph
  openGraph: {
    type: "website",
    locale: "fr_TN",
    url: "https://boura.tn",
    siteName: "Boura",
    title: "Boura - Fleuriste en Ligne Tunisie",
    description: SHORT_DESCRIPTION,
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "Boura - Bouquets de fleurs frais",
      },
    ],
  },

  // Twitter Card
  twitter: {
    card: "summary_large_image",
    site: "@boura",
    creator: "@boura",
    title: "Boura - Fleuriste en Ligne Tunisie",
    description: SHORT_DESCRIPTION,
    images: ["/og-image.jpg"],
  },

  // Verification (à remplir après création des comptes)
  verification: {
    // google: 'your-google-verification-code',
    // yandex: 'your-yandex-verification-code',
  },

  // Category
  category: "E-commerce",

  // Canonical
  alternates: {
    canonical: "/",
  },
};

export const viewport: Viewport = {
  themeColor: "#277475",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className={`${playfair.variable} ${inter.variable}`}>
      <head>
        {/* Google Analytics - À décommenter après création du compte */}
        {/* 
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-XXXXXXXXXX"
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-XXXXXXXXXX');
          `}
        </Script>
        */}
      </head>
      <body className="font-body antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:bg-[#277475] focus:text-white focus:px-4 focus:py-2 focus:rounded-lg focus:font-semibold"
        >
          Aller au contenu principal
        </a>
        <ErrorBoundary>
          <QueryProvider>
            <CartProvider>
              <ToastProvider>
                <Header />
                <main id="main-content" className="pt-0">{children}</main>
                <Footer />
                <CookieConsentManager />
              </ToastProvider>
            </CartProvider>
          </QueryProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
