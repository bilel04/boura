import { ContactActions } from "@/components/commerce/contact-actions";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { PageBanner } from "@/components/ui/page-header";
import { PageShell } from "@/components/ui/page-shell";
import { fetchShopInfo, readAt } from "@/lib/api/server";
import { ORDERING_ENABLED } from "@/lib/features";
import { HOW_TO_ORDER } from "@/lib/how-to-order";
import { SeedQueries } from "@/lib/seed-queries";
import { pageMetadata } from "@/lib/seo";
import { ORDER_MESSAGE } from "@/lib/whatsapp-message";
import { ArrowRight, Truck } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";

export const metadata = pageMetadata({
  title: "Comment commander un bouquet ?",
  description:
    "Choisissez votre bouquet, contactez la boutique par WhatsApp ou par téléphone, puis convenez de la livraison à Djerba ou du retrait.",
  path: "/commande-en-ligne",
});

export default async function CommandeEnLignePage() {
  // Once ordering is open this page has nothing left to announce.
  if (ORDERING_ENABLED) {
    redirect("/bouquets");
  }
  await connection();
  // En cas de panne, le navigateur réessaie : la page reste affichée
  const shop = await fetchShopInfo().catch(() => undefined);

  return (
    <SeedQueries at={readAt()} entries={[[["shop-info"], shop]]}>
      <PageShell>
        <PageBanner
          title="Comment commander ?"
          lead="Choisissez un bouquet, puis contactez la boutique. Vous réglez les détails ensemble."
          className="py-8 md:py-14"
        >
          <ContactActions
            message={ORDER_MESSAGE}
            primaryLabel="Écrire sur WhatsApp"
            callLabel="Appeler le {phone}"
            onBrand
            className="mx-auto mt-6 max-w-xl"
          />
        </PageBanner>

        <Container className="max-w-3xl py-10">
          <ol className="flex flex-col gap-6">
            {HOW_TO_ORDER.map((step, index) => (
              <li key={step.title} className="flex items-start gap-4">
                <span
                  aria-hidden
                  className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-dark font-semibold text-white"
                >
                  {index + 1}
                </span>
                <div>
                  <h2 className="text-lg font-semibold">{step.title}</h2>
                  <p className="text-muted-foreground">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-10 flex flex-col items-start gap-3 rounded-[18px] bg-soft p-6">
            <h2 className="font-heading text-xl font-semibold text-brand-dark">
              Rien ne se paie ni ne se réserve sur le site
            </h2>
            <p className="text-muted-foreground">
              La disponibilité, le jour et les frais sont confirmés par la boutique.
            </p>
            <Button asChild className="mt-2 w-full sm:w-auto">
              <Link href="/bouquets">
                Voir les bouquets
                <ArrowRight aria-hidden />
              </Link>
            </Button>
            <Link
              href="/livraison"
              className="inline-flex min-h-11 items-center gap-2 font-medium text-brand-dark underline underline-offset-4"
            >
              <Truck aria-hidden className="size-5" />
              Vérifier la livraison
            </Link>
          </div>
        </Container>
      </PageShell>
    </SeedQueries>
  );
}
