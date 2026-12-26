import { SITE_URL } from "@/lib/seo";

// Une seule page tant que la boutique n'est pas ouverte : pas de catalogue annoncé.
// Une route, car Next.js ne reconnaît pas sitemap.ts sous une autre extension.
export const dynamic = "force-static";

export function GET() {
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${SITE_URL}</loc></url>
</urlset>
`,
    { headers: { "Content-Type": "application/xml" } },
  );
}
