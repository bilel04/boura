import Link from "next/link";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { ContactActions } from "@/components/commerce/contact-actions";
import { Container } from "@/components/ui/container";
import { PageBanner } from "@/components/ui/page-header";
import { fetchDeliveryZones, fetchPaymentOptions, fetchShopInfo, fetchWeekSlots, readAt } from "@/lib/api/server";
import { deliveryHours, todayDeliveryHours } from "@/lib/delivery-hours";
import { ORDERING_ENABLED } from "@/lib/features";
import { formatPrice, hourLines } from "@/lib/format";
import { SeedQueries } from "@/lib/seed-queries";
import { DELIVERY_MESSAGE } from "@/lib/whatsapp-message";
import { Clock } from "lucide-react";
import { pageMetadata } from "@/lib/seo";
import { phoneHref, SITE } from "@/lib/site";
import { RetryButton } from "./retry-button";

export const metadata = pageMetadata({
  title: "Livraison de fleurs à Djerba",
  path: "/livraison",
  description: ORDERING_ENABLED
    ? "Zones, délais, créneaux et frais de livraison de fleurs et bouquets à Djerba — Boura."
    : "Zones, frais et horaires habituels de livraison de bouquets à Djerba, ou retrait en boutique — Boura.",
});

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
        <p>
          {ORDERING_ENABLED
            ? "Les frais ne peuvent pas être affichés. Ils vous seront indiqués avant de valider la commande."
            : "Les tarifs ne s’affichent pas pour le moment. La boutique vous donne les frais pour votre adresse."}
        </p>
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
      {ORDERING_ENABLED ? (
        <p className="mt-4 text-sm text-muted-foreground">
          Votre quartier n’est pas dans la liste ?{" "}
          <a href={phoneHref(shop.phone)} className="font-medium text-brand underline">
            Appelez-nous.
          </a>
        </p>
      ) : (
        <div className="mt-4 rounded-xl bg-soft p-4">
          <p className="font-semibold">Votre zone n’est pas dans la liste ?</p>
          <p className="mt-1 text-muted-foreground">
            Elle n’est pas desservie pour l’instant. Vous pouvez retirer le bouquet en boutique, ou demander une
            solution à l’équipe.
          </p>
          <a
            href={phoneHref(shop.phone)}
            className="inline-flex min-h-11 items-center font-medium text-brand-dark underline"
          >
            Appeler le {shop.phone}
          </a>
        </div>
      )}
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

/** Vitrine : la demande pour aujourd'hui, avec le contact. */
async function Today() {
  await connection();
  const [slots, shop] = await Promise.all([
    fetchWeekSlots().catch(() => []),
    fetchShopInfo().catch(() => undefined),
  ]);
  const now = readAt();
  const hours = todayDeliveryHours(slots, now);

  return (
    <SeedQueries at={now} entries={[[["shop-info"], shop]]}>
      {hours && (
        <p className="mb-3 flex items-center gap-2 font-semibold text-brand-dark">
          <Clock aria-hidden className="size-5 shrink-0" />
          Livraisons habituelles : {hours}
        </p>
      )}
      <h2 id="aujourdhui-title" className="font-heading text-2xl font-semibold text-brand-dark">
        Pour aujourd’hui, demandez confirmation à l’atelier
      </h2>
      <p className="mt-2 text-muted-foreground">
        Une livraison le jour même dépend des fleurs et des tournées. La boutique vous répond avant toute préparation.
      </p>
      <ContactActions message={DELIVERY_MESSAGE} number className="mt-5" />
    </SeedQueries>
  );
}

/** Vitrine : horaires de livraison et des boutiques, sans promesse. */
async function UsualHours() {
  await connection();
  const [slots, shop] = await Promise.all([
    fetchWeekSlots().catch(() => []),
    fetchShopInfo().catch(() => SITE),
  ]);
  const week = deliveryHours(slots);
  const shops = [
    { name: "Boutique de Midoun", hours: shop.hours },
    ...("houmtSoukActive" in shop && shop.houmtSoukActive === "true" && shop.houmtSoukHours
      ? [{ name: "Boutique de Houmt Souk", hours: shop.houmtSoukHours }]
      : []),
  ];

  return (
    <div className="space-y-4">
      {week.length > 0 && (
        <div>
          <h3 className="font-semibold text-gray-900">Livraison</h3>
          {week.map(({ days, hours }) => (
            <p key={days}>
              <span className="font-medium">{days}</span> : {hours}
            </p>
          ))}
        </div>
      )}
      {shops.map(({ name, hours }) => (
        <div key={name}>
          <h3 className="font-semibold text-gray-900">{name}</h3>
          {hourLines(hours).map(([day, time]) => (
            <p key={day + time}>{time ? `${day} : ${time}` : day}</p>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Vitrine : les boutiques où retirer le bouquet. */
async function Pickup() {
  await connection();
  const shop = await fetchShopInfo().catch(() => SITE);
  const houmtSouk =
    "houmtSoukActive" in shop && shop.houmtSoukActive === "true" ? shop.houmtSoukAddress : undefined;
  const places = [
    { name: "Boura Midoun", address: shop.address },
    ...(houmtSouk ? [{ name: "Boura Houmt Souk", address: houmtSouk }] : []),
  ];

  return (
    <ul className="space-y-4">
      {places.map(({ name, address }) => (
        <li key={name}>
          <h3 className="font-semibold text-gray-900">{name}</h3>
          <p className="whitespace-pre-line">{address}</p>
        </li>
      ))}
    </ul>
  );
}

async function Payment() {
  await connection();
  const options = await fetchPaymentOptions().catch(() => null);
  if (!options) {
    return (
      <li>
        {ORDERING_ENABLED
          ? "Paiement : les moyens disponibles sont indiqués au moment de la commande."
          : "Paiement : la boutique vous indique les moyens disponibles."}
      </li>
    );
  }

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
      <PageBanner
        title="Livraison"
        lead={ORDERING_ENABLED ? "Partout à Djerba" : "À Djerba, à une date convenue avec la boutique"}
      >
        <p className={ORDERING_ENABLED ? "mt-2 text-sm text-white/60" : "mt-2 text-sm text-white"}>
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
            {!ORDERING_ENABLED && (
              <section
                id="aujourdhui"
                aria-labelledby="aujourdhui-title"
                className="rounded-xl bg-surface p-6 shadow-sm sm:p-8"
              >
                <Suspense fallback={loading("Chargement des horaires du jour")}>
                  <Today />
                </Suspense>
              </section>
            )}
            <Block id="frais" title="Zones et frais">
              <Suspense fallback={loading("Chargement des zones")}>
                <Zones />
              </Suspense>
              <p className="mt-2 text-sm text-muted-foreground">
                Les commandes à livrer en dehors de Djerba ne peuvent pas être honorées pour l’instant.
              </p>
            </Block>

            {ORDERING_ENABLED ? (
              <Block id="creneaux" title="Créneaux et délais">
                <Suspense fallback={loading("Chargement des créneaux")}>
                  <Hours />
                </Suspense>
                <p className="mt-4">
                  Livraison le jour même : seuls les créneaux encore disponibles sont proposés au moment de la commande.
                </p>
                <p className="mt-2">Les jours fermés ne sont pas proposés à la commande.</p>
              </Block>
            ) : (
              <Block id="horaires" title="Horaires habituels">
                <Suspense fallback={loading("Chargement des horaires")}>
                  <UsualHours />
                </Suspense>
                <p className="mt-4 text-sm text-muted-foreground">
                  Sauf jours de fermeture. Ces horaires sont indicatifs : seule la boutique confirme un jour et une
                  heure.
                </p>
              </Block>
            )}
          </div>

          <div className="space-y-6">
            {!ORDERING_ENABLED && (
              <Block id="retrait" title="Retrait en boutique">
                <Suspense fallback={loading("Chargement des boutiques")}>
                  <Pickup />
                </Suspense>
                <p className="mt-4">Choisissez votre bouquet, puis convenez de l’heure de retrait avec la boutique.</p>
              </Block>
            )}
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
                  {ORDERING_ENABLED ? (
                    <>
                      Pour les occasions (anniversaire, mariage, Saint-Valentin, Fête des Mères, Aïd…), vous pouvez{" "}
                      <span className="font-medium">choisir la date de livraison souhaitée</span> lors de la commande.
                      Nous vous recommandons de commander à l’avance lors des périodes de forte demande afin de garantir
                      la disponibilité des fleurs et le créneau choisi.
                    </>
                  ) : (
                    "Indiquez la date souhaitée quand vous contactez la boutique. Elle vous confirme si la livraison est possible. En période de forte demande (Saint-Valentin, Fête des Mères, Aïd…), écrivez-nous à l’avance."
                  )}
                </Detail>
                <Detail title="Vérification à la réception">
                  À la remise du bouquet, le destinataire est invité à{" "}
                  <span className="font-medium">
                    vérifier la fraîcheur et la conformité du produit en présence du livreur
                  </span>
                  {". Tout défaut visible doit être signalé immédiatement, puis confirmé sous 24 à 48 heures à "}
                  <a href="mailto:contact@boura.tn" className="text-brand underline underline-offset-2">
                    contact@boura.tn
                  </a>
                  {" avec des photographies (voir la "}
                  <Link href="/cgv#art-9" className="text-brand underline underline-offset-2">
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
                  <Link href="/cgv#art-10" className="text-brand underline underline-offset-2">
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
