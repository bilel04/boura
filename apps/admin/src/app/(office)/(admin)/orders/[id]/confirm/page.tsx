import { Header } from "@/components/shared/Header/Header";
import { ConfirmDraftOrder } from "@/components/shared/Order/ConfirmDraftOrder";

export const metadata = { title: "Confirmer une pré-commande | Boura Admin" };

export default async function ConfirmDraftOrderPage({
  params,
}: {
  readonly params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    // Le titre, qui est dans l'en-tête, fait partie du contenu principal de cet écran
    <main>
      <Header title="Confirmer la pré-commande" />
      <div className="container mx-auto max-w-6xl bg-herbier-canvas px-4 py-4 sm:px-6">
        <ConfirmDraftOrder orderId={id} />
      </div>
    </main>
  );
}
