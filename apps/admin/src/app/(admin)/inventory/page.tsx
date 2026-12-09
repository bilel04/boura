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
    <main className="min-w-0 bg-herbier-canvas p-4 sm:p-6">
      <ErrorBoundary FallbackComponent={InventoryFallback}>
        <Suspense fallback={<InventorySkeleton />}>
          <InventoryView />
        </Suspense>
      </ErrorBoundary>
    </main>
  );
}