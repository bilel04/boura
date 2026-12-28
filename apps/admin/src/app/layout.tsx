import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/shared/Providers";
import { connection } from "next/server";
import { Toaster } from "@/components/ui/sonner";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Boura Admin",
  description: "Administration Boura - Gestion fleuriste",
  // Le back-office n'a rien à faire dans les résultats de recherche
  robots: { index: false, follow: false },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Le nonce change à chaque requête : aucune page ne peut être préparée à l'avance
  await connection();

  return (
    <html lang="fr" className={`${inter.variable} ${playfair.variable}`}>
      <body className="min-h-screen bg-background font-body text-on-background">
        <Providers>{children}<Toaster /></Providers>
      </body>
    </html>
  );
}