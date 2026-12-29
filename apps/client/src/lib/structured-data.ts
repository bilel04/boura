import { SITE_URL } from "@/lib/seo";
import type { ShopInfo } from "@/lib/site";

const postalAddress = (address: string) => ({
  "@type": "PostalAddress",
  streetAddress: address.replace(/\s*\n\s*/g, ", "),
  addressLocality: "Djerba",
  addressCountry: "TN",
});

// Sans coordonnées ni horaires structurés tant que la boutique ne les a pas
// validés : des valeurs fausses seraient reprises par les moteurs de recherche
export function localBusinesses(shop: ShopInfo) {
  const common = {
    "@type": "Florist",
    image: `${SITE_URL}/og-image.jpg`,
    logo: `${SITE_URL}/web-app-manifest-512x512.png`,
    url: SITE_URL,
    email: shop.email || undefined,
    priceRange: "$$",
    areaServed: "Djerba",
    sameAs: [shop.facebook, shop.instagram].filter(Boolean),
  };
  const houmtSouk = shop.houmtSoukActive === "true" && shop.houmtSoukAddress;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        ...common,
        "@id": SITE_URL,
        name: "Boura",
        telephone: shop.phone || undefined,
        address: shop.address ? postalAddress(shop.address) : undefined,
      },
      ...(houmtSouk
        ? [
            {
              ...common,
              "@id": `${SITE_URL}/#houmt-souk`,
              name: "Boura Houmt Souk",
              telephone: shop.houmtSoukPhone || shop.phone || undefined,
              address: postalAddress(houmtSouk),
            },
          ]
        : []),
    ],
  };
}

/** Fil d'Ariane, l'accueil compris. */
export const breadcrumb = (trail: { name: string; path: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [{ name: "Accueil", path: "" }, ...trail].map(({ name, path }, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name,
    item: `${SITE_URL}${path}`,
  })),
});
