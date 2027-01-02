import type { Metadata } from "next";

export const SITE_URL = "https://boura.tn";

/**
 * Titre, description, adresse canonique et image de partage d'une page. Next.js
 * remplace `openGraph` en bloc : il est donc redonné en entier.
 */
export function pageMetadata({
  title,
  description,
  path,
  image = "/og-image.jpg",
}: {
  title: string;
  description: string;
  path: string;
  image?: string;
}): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      locale: "fr_TN",
      siteName: "Boura",
      url: path,
      title: `${title} | Boura`,
      description,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | Boura`,
      description,
      images: [image],
    },
  };
}

/** Texte ramené à la longueur d'une description de page. */
export const summary = (text: string) => {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > 160 ? `${flat.slice(0, 157).trimEnd()}…` : flat;
};
