import { Header } from "@/components/shared/Header/Header";
import { CategoriesSkeleton } from "@/components/shared/Category/CategoriesSkeleton";

export default function CategoriesLoading() {
  return (
    <>
      <Header title="Catégories" />
      <main className="px-4 pt-2 sm:px-6">
        <CategoriesSkeleton />
      </main>
    </>
  );
}
