import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/shared/Providers";
import { authOptions } from "@/lib/auth";
import { getServerSession } from "next-auth";
import { connection } from "next/server";
import { Toaster } from 'sonner';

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
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Le nonce change à chaque requête : aucune page ne peut être préparée à l'avance
  await connection();
  // Lire la session côté serveur — évite le flash loading/unauthenticated
  // côté client et stoppe la boucle de re-renders useSession()
  const session = await getServerSession(authOptions);

  return (
    <html lang="fr" className={`${inter.variable} ${playfair.variable}`}>
      <body className="min-h-screen bg-background font-body text-on-background">
        <Providers session={session}>{children}<Toaster /></Providers>
      </body>
    </html>
  );
}