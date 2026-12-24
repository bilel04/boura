import { OrderDetail } from "@/components/shared/Order/OrderDetail ";

interface OrderDetailPageProps {
  readonly params: Promise<{ id: string }>;
  readonly searchParams: Promise<{ message?: string }>;
}

export default async function OrderDetailPage({
  params,
  searchParams,
}: OrderDetailPageProps) {
  const [{ id }, { message }] = await Promise.all([params, searchParams]);
  return <OrderDetail orderId={id} initialMessage={message} />;
}
