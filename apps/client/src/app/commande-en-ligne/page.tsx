import { OrderingSoonNotice } from "@/components/commerce/ordering-soon-notice";
import { ORDERING_ENABLED } from "@/lib/features";
import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Container } from "@/components/ui/container";
import { PageBanner } from "@/components/ui/page-header";

export const metadata: Metadata = {
  title: "Commande en ligne bientôt disponible",
  description:
    "La commande en ligne arrive bientôt sur boura.tn. En attendant, commandez vos bouquets par téléphone, WhatsApp ou via notre formulaire de contact.",
  alternates: { canonical: "/commande-en-ligne" },
};

export default function CommandeEnLignePage() {
  // Once ordering is open this page has nothing left to announce.
  if (ORDERING_ENABLED) {
    redirect("/bouquets");
  }

  return (
    <div className="min-h-screen bg-linear-to-b from-gray-50 to-white">
      <PageBanner
        title="La commande en ligne arrive bientôt"
        lead="Nous préparons la commande et le suivi en ligne. Nos bouquets, eux, sont déjà là."
      />

      <Container className="py-12 max-w-3xl">
        <p className="text-gray-700 text-lg mb-6">
          Parcourez la collection, choisissez votre bouquet, puis contactez-nous :
          nous prenons votre commande et organisons la livraison avec vous.
        </p>

        <OrderingSoonNotice />

        <div className="mt-10 text-center">
          <Link
            href="/bouquets"
            className="inline-flex items-center gap-2 text-brand font-semibold hover:gap-3 transition-all"
          >
            Découvrir nos bouquets
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </Container>
    </div>
  );
}
