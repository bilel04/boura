import { CategoriesSkeleton } from "@/components/shared/Category/CategoriesSkeleton";

export default function CategoriesLoading() {
  return (
    <main className="p-8">
      <CategoriesSkeleton />
    </main>
  );
}
