import { ConfirmDraftOrder } from "@/components/shared/Order/ConfirmDraftOrder";

export const metadata = { title: "Confirmer une précommande | Boura Admin" };

export default async function ConfirmDraftOrderPage({
  params,
}: {
  readonly params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="container mx-auto max-w-6xl bg-herbier-canvas px-4 py-6 sm:px-6">
      <ConfirmDraftOrder orderId={id} />
    </div>
  );
}
