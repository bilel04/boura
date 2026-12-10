import { OrderDetail } from "@/components/shared/Order/OrderDetail ";

interface OrderDetailPageProps {
  readonly params: Promise<{ id: string }>;
}

export default async function OrderDetailPage({
  params,
}: OrderDetailPageProps) {
  const { id } = await params;
  return <OrderDetail orderId={id} />;
}
