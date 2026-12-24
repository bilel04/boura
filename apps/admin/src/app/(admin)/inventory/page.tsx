import { Header } from "@/components/shared/Header/Header";
import { Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { InventoryView } from "@/components/shared/Inventory/InventoryView";
import { InventoryFallback } from "@/components/shared/Inventory/InventoryFallback";
import { InventorySkeleton } from "@/components/shared/Inventory/InventorySkeleton";

export const metadata = {
  title: "Produits — Boura Admin",
  description: "Gestion du stock et des actifs botaniques",
};

export default function InventoryPage() {
  return (
    <ErrorBoundary FallbackComponent={InventoryFallback}>
      <Suspense
        fallback={
          <>
            <Header title="Produits" />
            <main className="bg-herbier-canvas px-4 pt-2 sm:px-6">
              <InventorySkeleton />
            </main>
          </>
        }
      >
        <InventoryView />
      </Suspense>
    </ErrorBoundary>
  );
}
