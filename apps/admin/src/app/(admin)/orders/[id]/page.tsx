import { OrderDetail } from "@/components/shared/Order/OrderDetail ";

interface OrderDetailPageProps {
  readonly params: Promise<{ id: string }>;
}

export default async function OrderDetailPage({ params }: OrderDetailPageProps) {
  const { id } = await params;
  return (
    <main className="container max-w-6xl py-6 px-4 sm:px-6">
      <OrderDetail orderId={id} />
    </main>
  );
}
