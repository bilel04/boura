import { fetchCategories, readAt } from "@/lib/api/server";
import { SeedQueries } from "@/lib/seed-queries";
import { pageMetadata } from "@/lib/seo";
import { connection } from "next/server";
import { CategoriesList } from "./categories-list";

export const metadata = pageMetadata({
  title: "Bouquets par occasion à Djerba",
  description:
    "Les bouquets de Boura par occasion : mariage, anniversaire et autres compositions à Djerba.",
  path: "/categories",
});

export default async function CategoriesPage() {
  // Rendu à chaque visite : sans cela la page serait figée à la compilation
  await connection();
  const categories = await fetchCategories().catch(() => undefined);

  return (
    <SeedQueries at={readAt()} entries={[[["categories"], categories]]}>
      <CategoriesList />
    </SeedQueries>
  );
}
