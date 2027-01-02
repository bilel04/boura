/** Adresse publique de la boutique en ligne, pour les liens à partager. */
export const CLIENT_URL = "https://boura.tn";
export const occasionUrl = (slug: string) => `${CLIENT_URL}/occasions/${slug}`;
export const shownUrl = (slug: string) => occasionUrl(slug).replace("https://", "");
