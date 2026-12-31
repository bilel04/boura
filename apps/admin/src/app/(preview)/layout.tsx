import type { Metadata } from "next";
import { Jost, Playfair_Display } from "next/font/google";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { PreviewProviders } from "./providers";
import "./preview.css";

// Les polices du site, sous les noms que son thème attend
const playfair = Playfair_Display({ subsets: ["latin"], variable: "--font-playfair", display: "swap" });
const jost = Jost({ subsets: ["latin"], variable: "--font-jost", display: "swap" });

export const metadata: Metadata = {
  title: "Aperçu — Boura Admin",
  robots: { index: false, follow: false },
};

/** Second layout racine : le cadre d'aperçu ne charge ni les styles ni le menu de l'admin. */
export default async function PreviewLayout({ children }: { readonly children: ReactNode }) {
  // Le nonce change à chaque requête
  await connection();

  return (
    <html lang="fr" className={`${playfair.variable} ${jost.variable}`}>
      <body className="antialiased">
        <PreviewProviders>{children}</PreviewProviders>
      </body>
    </html>
  );
}
