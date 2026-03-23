import type { Metadata } from "next";
import { Playfair_Display, Inter } from "next/font/google";
import "./globals.css";
import { QueryProvider } from "@/lib/providers/query-provider";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";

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

// Metadata globale pour toute l'application
export const metadata: Metadata = {
  metadataBase: new URL("https://boura.tn"),
  title: {
    default: "Boura - Fleuriste en Ligne Tunisie",
    template: "%s | Boura", // Ex: "Bouquets | Boura"
  },
  description:
    "Fleuriste en ligne en Tunisie. Commandez vos bouquets de fleurs fraîches avec livraison rapide partout en Tunisie.",
  applicationName: "Boura",
  authors: [{ name: "Boura", url: "https://boura.tn" }],
  generator: "Next.js",
  keywords: [
    "fleuriste",
    "fleurs",
    "bouquets",
    "tunisie",
    "livraison",
    "roses",
    "mariage",
    "anniversaire",
    "boura",
  ],
  referrer: "origin-when-cross-origin",
  creator: "Boura",
  publisher: "Boura",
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
  manifest: "/site.webmanifest",
  themeColor: "#2d5f3f", // Couleur verte Boura
  openGraph: {
    type: "website",
    locale: "fr_TN",
    url: "https://boura.tn",
    siteName: "Boura",
    title: "Boura - Fleuriste en Ligne Tunisie",
    description:
      "Commandez vos bouquets de fleurs fraîches en ligne avec livraison rapide partout en Tunisie.",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "Boura - Bouquets de fleurs frais",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    site: "@boura",
    creator: "@boura",
  },
  viewport: {
    width: "device-width",
    initialScale: 1,
    maximumScale: 5,
  },
  verification: {
    // google: 'verification-code-here',
    // yandex: 'verification-code-here',
  },
  category: "E-commerce",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className={`${playfair.variable} ${inter.variable}`}>
      <head>
        {/* Google Analytics - À ajouter après création compte */}
        {/* <Script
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
        </Script> */}
      </head>
      <body className="font-body antialiased">
        <QueryProvider>
          <Header />
          <main className="pt-0">{children}</main>
          <Footer />
        </QueryProvider>
      </body>
    </html>
  );
}
