import { CalendarPlus, MapPin, MessageCircle } from "lucide-react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ProductCard } from "@/components/cards/product-card";
import { MapEmbed } from "@/components/contact/map-embed";
import { BeforeOpening } from "@/components/opening/before-opening";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { fetchFeaturedBouquets, fetchSettings, fetchShopInfo, readAt } from "@/lib/api/server";
import { transformBouquetsToCards } from "@/lib/api/transform-utils";
import { jsonLd } from "@/lib/json-ld";
import { opening } from "@/lib/opening";
import { offerTitle, visibleOffers } from "@/lib/opening-offers";
import { pageMetadata } from "@/lib/seo";
import { phoneHref, whatsappHref } from "@/lib/site";
import { breadcrumb, HOUMT_SOUK, localBusinesses } from "@/lib/structured-data";

// Image de partage sans date : les réseaux gardent les aperçus en mémoire
export const metadata = pageMetadata({
  title: "Boura Houmt Souk, fleuriste à la Marina",
  description:
    "Boura Houmt Souk, votre fleuriste à la Marina de Houmt Souk, Djerba : adresse, itinéraire, horaires et téléphone.",
  path: "/houmt-souk",
  image: "/images/ouverture/partage.jpg",
});

// La photo de la boutique s'affiche dès qu'elle est déposée ici
const PHOTO = "/images/ouverture/boutique.webp";
const HAS_PHOTO = existsSync(join(process.cwd(), "public", PHOTO));

const TITLE = "font-heading text-3xl font-semibold text-brand-dark md:text-4xl";
const ACTION = "w-full min-h-12 sm:w-auto";

const MAP_SRC = `https://www.google.com/maps?q=${HOUMT_SOUK.geo.latitude},${HOUMT_SOUK.geo.longitude}&z=17&hl=fr&output=embed`;

/** « Dimanche : 11h - 17h » → jour et heures face à face. */
const hourLines = (hours: string) =>
  hours
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => line.split(/\s*:\s+/, 2));

export default async function HoumtSoukPage() {
  await connection();
  // Une panne lève une erreur (« Réessayer »), à ne pas confondre avec une boutique retirée
  const shop = await fetchShopInfo();
  const address = shop.houmtSoukAddress;
  if (shop.houmtSoukActive !== "true" || !address) notFound();

  const [featured, settings] = await Promise.all([
    fetchFeaturedBouquets().catch(() => []),
    fetchSettings().catch(() => undefined),
  ]);
  const bouquets = transformBouquetsToCards(featured, settings?.newBadgeDays)
    .filter((bouquet) => bouquet.isAvailable !== false)
    .slice(0, 4);
  const computedAt = readAt();
  const event = opening(shop, computedAt);
  const offers = visibleOffers();
  const phone = shop.houmtSoukPhone || shop.phone;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(localBusinesses(shop, computedAt))} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd(breadcrumb([{ name: "Boura Houmt Souk", path: "/houmt-souk" }]))}
      />

      <section className="relative overflow-hidden lining-nums">
        <Image
          src="/images/ouverture/fleurs-angle.webp"
          alt=""
          width={1536}
          height={1300}
          sizes="(min-width: 1024px) 380px, 180px"
          className="pointer-events-none absolute top-0 right-0 h-auto w-44 lg:w-96"
        />
        <Container className="relative grid items-center gap-8 py-10 lg:grid-cols-2 lg:py-16">
          {HAS_PHOTO && (
            <div className="relative order-first aspect-[4/5] w-full max-w-md justify-self-center overflow-hidden rounded-t-full rounded-b-2xl bg-soft lg:order-last">
              <Image src={PHOTO} alt="La boutique Boura à la Marina de Houmt Souk" fill priority sizes="(min-width: 1024px) 450px, 100vw" className="object-cover" />
            </div>
          )}
          <div className={HAS_PHOTO ? undefined : "pt-24 lg:pt-0"}>
            <h1 className="font-heading text-[clamp(2.75rem,7vw,5.5rem)] leading-none font-semibold text-brand-dark">
              Boura <br />
              Houmt Souk
            </h1>
            {event && (
              <BeforeOpening shop={shop} computedAt={computedAt}>
                <p className="mt-5 text-xl md:text-2xl">
                  <span className="block font-semibold text-rose">
                    Ouverture le {event.date} {shop.houmtSoukOpeningDate?.slice(0, 4)}
                  </span>
                  à la Marina, de {event.start} à {event.end}
                </p>
              </BeforeOpening>
            )}

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Button asChild className={ACTION}>
                <a href={HOUMT_SOUK.hasMap} target="_blank" rel="noopener noreferrer">
                  <MapPin />
                  Itinéraire
                </a>
              </Button>
              <Button asChild variant="secondary" className={ACTION}>
                <a href={whatsappHref("Bonjour Boura Houmt Souk,", phone)} target="_blank" rel="noopener noreferrer">
                  <MessageCircle />
                  WhatsApp
                </a>
              </Button>
              {event && (
                <BeforeOpening shop={shop} computedAt={computedAt}>
                  <Button asChild variant="secondary" className={ACTION}>
                    <a href="/houmt-souk/ouverture.ics">
                      <CalendarPlus />
                      Ajouter à mon agenda
                    </a>
                  </Button>
                </BeforeOpening>
              )}
            </div>
          </div>
        </Container>

        {event && offers.length > 0 && (
          <BeforeOpening shop={shop} computedAt={computedAt}>
            <Container className="flex flex-col gap-4 pb-12">
              {offers.map((offer) => (
                <div key={offer.id} className="rounded-2xl bg-rose px-6 py-10 text-white md:px-14 md:py-14">
                  {!offer.confirmed && (
                    <span className="mb-4 inline-block rounded-full border border-dashed border-white px-3 py-1 text-sm">
                      Exemple, à confirmer
                    </span>
                  )}
                  <p className="max-w-xl font-heading text-3xl text-balance md:text-4xl">{offerTitle(offer, event.date)}</p>
                </div>
              ))}
            </Container>
          </BeforeOpening>
        )}
      </section>

      <section aria-labelledby="nous-trouver" className="bg-surface py-12 lg:py-16">
        <Container className="grid gap-8 lg:grid-cols-[2fr_3fr] lg:gap-16">
          <div>
            <h2 id="nous-trouver" className={TITLE}>
              Nous trouver
            </h2>
            <p className="mt-5 text-lg whitespace-pre-line">{address}</p>
            {shop.houmtSoukHours && (
              <dl className="mt-6 lining-nums">
                {hourLines(shop.houmtSoukHours).map(([day, hours]) => (
                  <div key={day} className="flex justify-between gap-4 border-b border-border py-3">
                    <dt>{day}</dt>
                    <dd className="font-semibold">{hours}</dd>
                  </div>
                ))}
              </dl>
            )}
            {phone && (
              <p className="mt-6">
                Téléphone et WhatsApp
                <a href={phoneHref(phone)} className="flex min-h-11 w-fit items-center text-xl font-semibold text-brand-dark underline underline-offset-4">
                  {phone}
                </a>
              </p>
            )}
          </div>
          <div className="self-start overflow-hidden rounded-2xl">
            <MapEmbed
              address={address}
              place={{ title: "Boura Houmt Souk sur Google Maps", src: MAP_SRC, href: HOUMT_SOUK.hasMap }}
            />
          </div>
        </Container>
      </section>

      {bouquets.length > 0 && (
        <section aria-labelledby="quelques-bouquets" className="py-12 lg:py-16">
          <Container>
            <h2 id="quelques-bouquets" className={TITLE}>
              Quelques bouquets
            </h2>
            <div className="mt-7 grid grid-cols-2 gap-5 lg:grid-cols-4">
              {bouquets.map((bouquet) => (
                <ProductCard key={bouquet.id} {...bouquet} />
              ))}
            </div>
            <p className="mt-7 text-lg">Un bouquet vous plaît ? Appelez-nous ou écrivez-nous sur WhatsApp.</p>
          </Container>
        </section>
      )}

      <section aria-labelledby="midoun" className="bg-brand-dark py-12 text-white">
        <Container className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 id="midoun" className="font-heading text-3xl font-semibold md:text-4xl">
              Et toujours à Midoun
            </h2>
            <p className="mt-3 text-white/85">Notre première boutique vous accueille aussi.</p>
          </div>
          <div className="whitespace-pre-line text-white/85 lining-nums">
            <p>{shop.address}</p>
            <p className="mt-3">{shop.hours}</p>
          </div>
        </Container>
      </section>
    </>
  );
}
