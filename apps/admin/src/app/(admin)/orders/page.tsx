import { OrdersTable } from "@/components/shared/Order/OrdersTable";

export default function OrdersPage() {
  return (
    <main className="container max-w-6xl py-6 px-4 sm:px-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold sm:text-3xl">Commandes</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Gérez et suivez toutes les commandes de la boutique.
        </p>
      </div>
      <OrdersTable />
    </main>
  );
}
