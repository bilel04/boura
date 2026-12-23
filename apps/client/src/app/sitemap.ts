import type { Schemas } from '@boura/api-types';
import { MetadataRoute } from 'next';
import { ORDERING_ENABLED } from '@/lib/features';

const BASE_URL = 'https://boura.tn';

// Rebuilt hourly so new bouquets appear without a deployment.
export const revalidate = 3600;

// The sitemap must still be served when the API is down or not yet reachable
// at build time, so a failed fetch only drops the bouquet entries.
async function fetchBouquets(): Promise<Schemas['PublicBouquetDto'][]> {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/bouquets?page=1&limit=500`,
      { signal: AbortSignal.timeout(5000) },
    );
    if (!response.ok) return [];
    const body = (await response.json()) as Schemas['PaginatedPublicBouquetsDto'];
    return Array.isArray(body?.data) ? body.data : [];
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticPages: MetadataRoute.Sitemap = [
    { url: BASE_URL, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${BASE_URL}/bouquets`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${BASE_URL}/categories`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/contact`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/livraison`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${BASE_URL}/politique-de-confidentialite`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    ORDERING_ENABLED
      ? { url: `${BASE_URL}/cgv`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 }
      : { url: `${BASE_URL}/commande-en-ligne`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
  ];

  const bouquets = await fetchBouquets();
  const bouquetPages: MetadataRoute.Sitemap = bouquets.map((bouquet) => ({
    url: `${BASE_URL}/bouquets/${bouquet.slug ?? bouquet.id}`,
    lastModified: new Date(bouquet.updatedAt ?? bouquet.createdAt),
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  return [...staticPages, ...bouquetPages];
}
