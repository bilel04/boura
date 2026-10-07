import { OrderingSoonNotice } from "@/components/commerce/ordering-soon-notice";
import { ORDERING_ENABLED } from "@/lib/features";
import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { PageBanner } from "@/components/ui/page-header";
import { PageShell } from "@/components/ui/page-shell";

export const metadata: Metadata = {
  title: "Commande en ligne bientôt disponible",
  description:
    "La commande en ligne arrive bientôt sur boura.tn. En attendant, commandez vos bouquets par téléphone, WhatsApp ou via notre formulaire de contact : livraison à Djerba, 7j/7.",
  alternates: { canonical: "/commande-en-ligne" },
};

const STEPS = [
  {
    title: "Choisissez",
    text: "Parcourez la collection et repérez le bouquet qui vous plaît.",
  },
  {
    title: "Contactez-nous",
    text: "Appelez-nous, écrivez-nous sur WhatsApp ou par le formulaire. Nous confirmons avec vous le bouquet, le jour et l'adresse.",
  },
  {
    title: "Recevez",
    text: "Nous préparons votre bouquet et le livrons à Djerba, 7j/7.",
  },
];

export default function CommandeEnLignePage() {
  // Once ordering is open this page has nothing left to announce.
  if (ORDERING_ENABLED) {
    redirect("/bouquets");
  }

  return (
    <PageShell>
      <PageBanner
        title="La commande en ligne arrive bientôt"
        lead="Nous préparons la commande et le suivi en ligne. Nos bouquets, eux, sont déjà là."
      />

      <Container className="max-w-3xl py-12">
        <p className="text-center text-lg text-muted-foreground">
          En attendant, passer commande est simple : vous choisissez, nous nous occupons du reste.
        </p>

        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="rounded-[18px] bg-soft p-5">
              <span
                aria-hidden
                className="flex size-9 items-center justify-center rounded-full bg-brand font-semibold text-white"
              >
                {index + 1}
              </span>
              <h2 className="mt-3 font-heading text-xl font-semibold text-brand-dark">
                {step.title}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>

        <div className="mt-10">
          <OrderingSoonNotice />
        </div>

        <div className="mt-10 text-center">
          <Button asChild variant="link">
            <Link href="/bouquets">
              Découvrir nos bouquets
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
      </Container>
    </PageShell>
  );
}
