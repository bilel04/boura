import { Header } from "@/components/shared/Header/Header";
import { InventorySkeleton } from "@/components/shared/Inventory/InventorySkeleton";

export default function InventoryLoading() {
  return (
    <>
      <Header title="Produits" />
      <main className="bg-herbier-canvas px-4 pt-2 sm:px-6">
        <InventorySkeleton />
      </main>
    </>
  );
}
