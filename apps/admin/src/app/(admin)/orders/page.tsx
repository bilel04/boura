import { Header } from "@/components/shared/Header/Header";
import { OrderCreationActions } from "@/components/shared/Order/OrderCreationActions";
import { OrdersTable } from "@/components/shared/Order/OrdersTable";

export default function OrdersPage() {
  return (
    <>
      <Header title="Commandes" actions={<OrderCreationActions />} />
      <main className="min-w-0 bg-herbier-canvas px-4 pt-2 pb-[calc(5rem+env(safe-area-inset-bottom))] sm:px-6 lg:pb-6">
        <OrdersTable />
      </main>
    </>
  );
}
