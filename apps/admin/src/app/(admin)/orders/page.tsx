import { OrdersTable } from "@/components/shared/Order/OrdersTable";

export default function OrdersPage() {
  return (
    <main className="min-h-full rounded-2xl bg-herbier-canvas py-6 px-4 sm:px-6">
      <div className="mb-6">
        <h1 className="font-heading text-2xl font-semibold text-primary sm:text-3xl">Commandes</h1>
      </div>
      <OrdersTable />
    </main>
  );
}
