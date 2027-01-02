import type { Schemas } from '@boura/api-types';
import { MetadataRoute } from 'next';
import { ORDERING_ENABLED } from '@/lib/features';
import { occasionHref } from '@/lib/occasions';
import { SITE_URL } from '@/lib/seo';

// Rebuilt hourly so new bouquets appear without a deployment.
export const revalidate = 3600;

// The sitemap must still be served when the API is down or not yet reachable
// at build time, so a failed fetch only drops the entries it would have given.
async function fetchList<T>(path: string, read: (body: unknown) => unknown): Promise<T[]> {
  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${path}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return [];
    const list = read(await response.json());
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // No `lastModified` here: their real date is not known, and a date that is
  // always "now" teaches search engines to ignore every date of the file.
  const staticPages: MetadataRoute.Sitemap = [
    { url: SITE_URL, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE_URL}/bouquets`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${SITE_URL}/categories`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${SITE_URL}/contact`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/livraison`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE_URL}/politique-de-confidentialite`, changeFrequency: 'yearly', priority: 0.3 },
    ORDERING_ENABLED
      ? { url: `${SITE_URL}/cgv`, changeFrequency: 'yearly', priority: 0.3 }
      : { url: `${SITE_URL}/commande-en-ligne`, changeFrequency: 'monthly', priority: 0.5 },
  ];

  // La page de la seconde boutique n'existe que si elle est proposée
  const houmtSouk: MetadataRoute.Sitemap = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/shop-info`, {
    signal: AbortSignal.timeout(5000),
  })
    .then((response) => response.json())
    .then((shop: Schemas['ShopInfoDto']) =>
      shop.houmtSoukActive === 'true'
        ? [{ url: `${SITE_URL}/houmt-souk`, changeFrequency: 'monthly' as const, priority: 0.8 }]
        : [],
    )
    .catch(() => []);

  const [categories, bouquets] = await Promise.all([
    fetchList<Schemas['PublicCategoryDto']>('/categories', (body) => body),
    fetchList<Schemas['PublicBouquetDto']>(
      '/bouquets?page=1&limit=500',
      (body) => (body as Schemas['PaginatedPublicBouquetsDto'])?.data,
    ),
  ]);

  // An occasion without a bouquet is `noindex`: see occasions/[slug]
  const occasionPages: MetadataRoute.Sitemap = categories
    .filter((category) => category.slug && category.bouquetCount > 0)
    .map((category) => ({
      url: `${SITE_URL}${occasionHref(category)}`,
      changeFrequency: 'weekly',
      priority: 0.9,
    }));
  const bouquetPages: MetadataRoute.Sitemap = bouquets.map((bouquet) => ({
    url: `${SITE_URL}/bouquets/${bouquet.slug ?? bouquet.id}`,
    lastModified: new Date(bouquet.updatedAt ?? bouquet.createdAt),
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  return [...staticPages, ...houmtSouk, ...occasionPages, ...bouquetPages];
}
