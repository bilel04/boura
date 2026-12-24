import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { Container } from "@/components/ui/container";
import { PageBanner } from "@/components/ui/page-header";
import { fetchDeliveryZones, fetchPaymentOptions, fetchShopInfo, fetchWeekSlots } from "@/lib/api/server";
import { deliveryHours } from "@/lib/delivery-hours";
import { formatPrice } from "@/lib/format";
import { phoneHref, SITE } from "@/lib/site";
import { RetryButton } from "./retry-button";

export const metadata: Metadata = {
  title: "Livraison",
  alternates: { canonical: "/livraison" },
  description:
    "Zones, délais, créneaux et frais de livraison de fleurs et bouquets à Djerba — Boura.",
  robots: { index: true, follow: true },
};

// Créneaux, tarifs et moyens de paiement viennent de l'admin : relus à chaque visite.
// Chacun a son attente, pour que le reste de la page s'affiche tout de suite.

async function Zones() {
  await connection();
  const [zones, shop] = await Promise.all([
    fetchDeliveryZones().catch(() => []),
    fetchShopInfo().catch(() => SITE),
  ]);

  if (!zones.length) {
    return (
      <div className="space-y-4">
        <p>Les frais ne peuvent pas être affichés. Ils vous seront indiqués avant de valider la commande.</p>
        <RetryButton />
      </div>
    );
  }
  return (
    <>
      <ul className="divide-y divide-gray-100">
        {zones.map((zone) => (
          <li key={zone.id} className="flex justify-between gap-4 py-3">
            <span>{zone.name}</span>
            <span className="shrink-0 font-medium text-brand">{formatPrice(zone.price)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-muted-foreground">
        Votre quartier n’est pas dans la liste ?{" "}
        <a href={phoneHref(shop.phone)} className="font-medium text-brand underline">
          Appelez-nous.
        </a>
      </p>
    </>
  );
}

async function Hours() {
  await connection();
  const week = deliveryHours(await fetchWeekSlots().catch(() => []));

  if (!week.length) return <p>Les créneaux disponibles sont affichés au moment de la commande.</p>;
  return (
    <ul className="space-y-2">
      {week.map(({ days, hours }) => (
        <li key={days}>
          <span className="font-medium">{days}</span> : {hours}
        </li>
      ))}
    </ul>
  );
}

async function Payment() {
  await connection();
  const options = await fetchPaymentOptions().catch(() => null);
  if (!options) return <li>Paiement : les moyens disponibles sont indiqués au moment de la commande.</li>;

  const means = [
    "espèces à la remise",
    "en boutique",
    options.bankTransfer && "virement",
    options.moneyTransfer && "mandat",
  ].filter((mean): mean is string => Boolean(mean));
  return (
    <li>
      Paiement : {means.slice(0, -1).join(", ")} ou {means[means.length - 1]}.
      <span className="mt-1 block text-sm text-muted-foreground">Un cadeau livré se paie à l’avance.</span>
    </li>
  );
}

const loading = (label: string) => (
  <div role="status" aria-label={label} className="h-24 animate-pulse rounded-lg bg-gray-100" />
);

function Block({ id, title, children }: Readonly<{ id: string; title: string; children: ReactNode }>) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="rounded-xl bg-surface p-6 text-gray-700 shadow-sm sm:p-8">
      <h2 id={`${id}-title`} className="mb-4 font-heading text-2xl font-semibold text-brand-dark">{title}</h2>
      {children}
    </section>
  );
}

function Detail({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <div>
      <h3 className="mb-1 font-semibold text-gray-900">{title}</h3>
      <p className="leading-relaxed">{children}</p>
    </div>
  );
}

export default function LivraisonPage() {
  return (
    <div>
      <PageBanner title="Livraison" lead="Partout à Djerba">
        <p className="mt-2 text-sm text-white/60">
          {"Cette page fait partie intégrante de nos "}
          <Link href="/cgv" className="text-white/80 underline hover:text-white">
            Conditions Générales de Vente
          </Link>
          {"."}
        </p>
      </PageBanner>

      <Container className="max-w-5xl py-10">
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <div className="space-y-6">
            <Block id="frais" title="Zones et frais">
              <Suspense fallback={loading("Chargement des zones")}>
                <Zones />
              </Suspense>
              <p className="mt-2 text-sm text-muted-foreground">
                Les commandes à livrer en dehors de Djerba ne peuvent pas être honorées pour l’instant.
              </p>
            </Block>

            <Block id="creneaux" title="Créneaux et délais">
              <Suspense fallback={loading("Chargement des créneaux")}>
                <Hours />
              </Suspense>
              <p className="mt-4">
                Livraison le jour même : seuls les créneaux encore disponibles sont proposés au moment de la commande.
              </p>
              <p className="mt-2">Les jours fermés ne sont pas proposés à la commande.</p>
            </Block>
          </div>

          <div className="space-y-6">
            <Block id="a-la-livraison" title="À la livraison">
              <ul className="space-y-3">
                <li>À préparer : adresse et repère, nom et téléphone du destinataire.</li>
                <li>En cas d’absence : nous appelons. Une seconde présentation peut être organisée.</li>
                <li>Cadeau : aucun prix joint au bouquet.</li>
                <Suspense fallback={<li>Paiement : chargement…</li>}>
                  <Payment />
                </Suspense>
              </ul>
            </Block>

            <Block id="conditions" title="Conditions détaillées">
              <div className="space-y-5">
                <Detail title="Livraison à une date précise">
                  Pour les occasions (anniversaire, mariage, Saint-Valentin, Fête des Mères, Aïd…), vous pouvez{" "}
                  <span className="font-medium">choisir la date de livraison souhaitée</span> lors de la commande.
                  Nous vous recommandons de commander à l’avance lors des périodes de forte demande afin de garantir
                  la disponibilité des fleurs et le créneau choisi.
                </Detail>
                <Detail title="Vérification à la réception">
                  À la remise du bouquet, le destinataire est invité à{" "}
                  <span className="font-medium">
                    vérifier la fraîcheur et la conformité du produit en présence du livreur
                  </span>
                  {". Tout défaut visible doit être signalé immédiatement, puis confirmé sous 24 à 48 heures à "}
                  <a href="mailto:contact@boura.tn" className="text-brand hover:underline">
                    contact@boura.tn
                  </a>
                  {" avec des photographies (voir la "}
                  <Link href="/cgv#art-9" className="text-brand hover:underline">
                    garantie de fraîcheur dans nos CGV
                  </Link>
                  {")."}
                </Detail>
                <Detail title="Variété indisponible">
                  Les fleurs étant des produits naturels et saisonniers, une variété peut être momentanément
                  indisponible. Dans ce cas, nous vous proposons une{" "}
                  <span className="font-medium">substitution par une fleur de valeur et de style équivalents</span>
                  {", ou le "}
                  <span className="font-medium">remboursement intégral</span>
                  {", conformément à l'"}
                  <Link href="/cgv#art-10" className="text-brand hover:underline">
                    Article 10 de nos CGV
                  </Link>
                  {"."}
                </Detail>
              </div>
            </Block>
          </div>
        </div>

        <div className="pt-8 text-center">
          <Link href="/bouquets" className="inline-flex min-h-11 items-center gap-2 font-medium text-brand hover:text-brand-dark">
            Voir les bouquets →
          </Link>
        </div>
      </Container>
    </div>
  );
}
