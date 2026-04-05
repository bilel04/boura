import { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://boura.tn';

  // Pages statiques
  const staticPages = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'daily' as const,
      priority: 1,
    },
    {
      url: `${baseUrl}/bouquets`,
      lastModified: new Date(),
      changeFrequency: 'daily' as const,
      priority: 0.9,
    },
    {
      url: `${baseUrl}/categories`,
      lastModified: new Date(),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    },
    {
      url: `${baseUrl}/contact`,
      lastModified: new Date(),
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    },
  ];

  // TODO: Fetch dynamic bouquets from API
  // const bouquets = await fetch(`${baseUrl}/api/bouquets`).then(res => res.json());
  // const bouquetPages = bouquets.map(bouquet => ({
  //   url: `${baseUrl}/bouquets/${bouquet.slug}`,
  //   lastModified: bouquet.updated_at,
  //   changeFrequency: 'weekly' as const,
  //   priority: 0.8,
  // }));

  // TODO: Fetch dynamic categories from API
  // const categories = await fetch(`${baseUrl}/api/categories`).then(res => res.json());
  // const categoryPages = categories.map(category => ({
  //   url: `${baseUrl}/categories/${category.slug}`,
  //   lastModified: category.updated_at,
  //   changeFrequency: 'weekly' as const,
  //   priority: 0.7,
  // }));

  return [
    ...staticPages,
    // ...bouquetPages,
    // ...categoryPages,
  ];
}