import { SITE_URL } from "@/lib/seo";
import type { ShopInfo } from "@/lib/site";

const postalAddress = (address: string) => ({
  "@type": "PostalAddress",
  streetAddress: address.replace(/\s*\n\s*/g, ", "),
  addressLocality: "Djerba",
  addressCountry: "TN",
});

// Position des fiches Google des boutiques : l'admin ne la porte pas, à revoir
// ici si une boutique déménage
const place = (latitude: number, longitude: number, mapId: string) => ({
  geo: { "@type": "GeoCoordinates", latitude, longitude },
  hasMap: `https://maps.app.goo.gl/${mapId}`,
});
const MIDOUN = place(33.8081233, 10.991475, "A7ohuy2vuWKpUDdA9");
export const HOUMT_SOUK = place(33.8849382, 10.8563409, "2Nrcuyxj8Xe1suSTA");

// Sans horaires structurés tant que la boutique ne les a pas
// validés : des valeurs fausses seraient reprises par les moteurs de recherche
export function localBusinesses(shop: ShopInfo, now = Date.now()) {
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
  // Déclarée avant son ouverture, la boutique passerait pour déjà ouverte
  const opensAt = Date.parse(`${shop.houmtSoukOpeningDate}T${shop.houmtSoukOpeningStart}:00+01:00`);
  const houmtSouk = shop.houmtSoukActive === "true" && !(now < opensAt) && shop.houmtSoukAddress;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        ...common,
        "@id": SITE_URL,
        name: "Boura",
        telephone: shop.phone || undefined,
        address: shop.address ? postalAddress(shop.address) : undefined,
        ...MIDOUN,
      },
      ...(houmtSouk
        ? [
            {
              ...common,
              "@id": `${SITE_URL}/#houmt-souk`,
              name: "Boura Houmt Souk",
              telephone: shop.houmtSoukPhone || shop.phone || undefined,
              address: postalAddress(houmtSouk),
              ...HOUMT_SOUK,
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
