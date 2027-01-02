import { ContactActions } from "@/components/commerce/contact-actions";
import { BouquetFinder } from "@/components/home/bouquet-finder";
import { FeaturedBouquets } from "@/components/home/featured-bouquets";
import { VitrineFinder } from "@/components/home/vitrine-finder";
import { OpeningCarousel } from "@/components/opening/opening-carousel";
import { QuickCategories } from "@/components/quick-categories";
import { Container, Section } from "@/components/ui/container";
import { Reveal } from "@/components/ui/reveal";
import { bouquetKeys } from "@/lib/api/bouquet-keys";
import { fetchFeaturedBouquets, fetchSettings, fetchShopInfo, readAt } from "@/lib/api/server";
import { ORDERING_ENABLED } from "@/lib/features";
import { HOW_TO_ORDER } from "@/lib/how-to-order";
import { jsonLd } from "@/lib/json-ld";
import { SeedQueries } from "@/lib/seed-queries";
import { opening } from "@/lib/opening";
import { visibleOffers } from "@/lib/opening-offers";
import { ORDER_MESSAGE } from "@/lib/whatsapp-message";
import { HOUMT_SOUK, localBusinesses } from "@/lib/structured-data";
import { ArrowRight, BadgeCheck, HandHeart, Truck } from "lucide-react";
import type { Metadata } from "next";
import { existsSync } from "node:fs";
import { join } from "node:path";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";

// The photo the home page has always opened on. A local file in
// public/images/ takes over as soon as it is dropped there.
const LOCAL_HERO_IMAGE = "/images/hero-boutique.png";
const HERO_IMAGE = existsSync(join(process.cwd(), "public", LOCAL_HERO_IMAGE))
  ? LOCAL_HERO_IMAGE
  : "https://images.unsplash.com/photo-1487070183336-b863922373d4?w=1920&h=1080&fit=crop";

// La carte Marina reste sans photo tant que ce fichier n'est pas déposé (next.config.ts)
const marinaPhoto = process.env.HAS_MARINA_PHOTO === "true" ? "/images/ouverture/marina.webp" : undefined;

const HEADING =
  "font-heading text-[clamp(1.75rem,3vw,2.375rem)] font-semibold text-balance text-brand-dark";

const TRUST = [
  {
    icon: BadgeCheck,
    color: "text-brand",
    title: "Satisfait ou relivré",
    text: "Le bouquet reçu ne correspond pas à votre commande ? Nous le relivrons gratuitement.",
  },
  {
    icon: HandHeart,
    color: "text-rose",
    title: "Composé à la main",
    text: "Chaque création est réalisée par nos artisans fleuristes, juste avant la livraison.",
  },
  {
    icon: Truck,
    color: "text-gold-dark",
    title: ORDERING_ENABLED ? "Livraison 7j/7" : "Livraison à Djerba",
    text: ORDERING_ENABLED
      ? "Remise en main propre à domicile, au bureau ou dans un établissement."
      : "À domicile, au bureau ou dans un établissement. Le jour se fixe avec la boutique.",
  },
];

const STEPS = ORDERING_ENABLED
  ? [
      {
        title: "Je choisis",
        text: "Un bouquet parmi notre collection, selon l'occasion.",
      },
      {
        title: "Je personnalise",
        text: "J'ajoute un mot doux et je choisis la date de livraison.",
      },
      {
        title: "Boura s'occupe du reste",
        text: "Le bouquet est composé puis livré en main propre. Je suis ma commande en ligne.",
      },
    ]
  : HOW_TO_ORDER;

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function HomePage() {
  // Rendu à chaque visite : les bouquets mis en avant viennent de l'API
  await connection();
  // En cas de panne, le navigateur réessaie : l'accueil reste affiché
  const [featured, settings, shop] = await Promise.all([
    fetchFeaturedBouquets().catch(() => undefined),
    fetchSettings().catch(() => undefined),
    fetchShopInfo().catch(() => undefined),
  ]);

  const computedAt = readAt();

  return (
    <>
      {shop && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={jsonLd(localBusinesses(shop))}
        />
      )}

      {shop && opening(shop, computedAt) && (
        <OpeningCarousel
          shop={shop}
          computedAt={computedAt}
          offers={visibleOffers()}
          address={(shop.houmtSoukAddress ?? "").split("\n").map((line) => line.trim().replace(/,$/, "")).filter(Boolean).join(", ")}
          directions={HOUMT_SOUK.hasMap}
          marinaPhoto={marinaPhoto}
        />
      )}

      <Container className="pt-7">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="relative flex min-h-[380px] flex-col justify-end overflow-hidden rounded-2xl bg-brand-gradient md:min-h-[440px]">
            <Image
              src={HERO_IMAGE}
              alt=""
              fill
              priority
              sizes="(min-width: 1280px) 760px, 100vw"
              className="animate-hero-zoom object-cover motion-reduce:animate-none"
            />
            <div className="absolute inset-0 bg-linear-to-t from-[rgb(16_46_44/0.85)] via-[rgb(16_46_44/0.35)] via-55% to-transparent to-85%" />

            <div className="relative flex flex-col gap-4 p-[clamp(1.5rem,4vw,3rem)]">
              {/* Le métier et le lieu font partie du titre : ce sont les mots cherchés */}
              <h1 className="flex flex-col gap-4">
                <span
                  style={{ animationDelay: "150ms" }}
                  className="animate-fade-in-up text-[13px] font-medium tracking-[0.2em] text-gold-light uppercase motion-reduce:animate-none"
                >
                  Fleuriste à Djerba
                </span>{" "}
                <span
                  style={{ animationDelay: "300ms" }}
                  className="max-w-[560px] animate-fade-in-up font-heading text-[clamp(2.5rem,5vw,4rem)] leading-[1.04] font-semibold text-white motion-reduce:animate-none"
                >
                  Offrez de la Beauté
                </span>
              </h1>
              <p
                style={{ animationDelay: "450ms" }}
                className="max-w-[460px] animate-fade-in-up text-lg leading-normal text-white/85 motion-reduce:animate-none"
              >
                Des bouquets artisanaux qui racontent votre histoire
              </p>
              <div
                style={{ animationDelay: "600ms" }}
                className="animate-fade-in-up motion-reduce:animate-none"
              >
                <Link
                  href="/bouquets"
                  className="inline-flex items-center gap-2.5 rounded-full bg-white px-6 py-3.5 text-[15px] font-semibold text-brand-dark transition-colors hover:bg-soft"
                >
                  Découvrir la collection
                  <ArrowRight aria-hidden className="size-4" />
                </Link>
              </div>
            </div>
          </div>

          <div
            style={{ animationDelay: "250ms" }}
            className="animate-fade-in-up motion-reduce:animate-none"
          >
            {ORDERING_ENABLED ? <BouquetFinder /> : <VitrineFinder />}
          </div>
        </div>

        {!ORDERING_ENABLED && (
          <SeedQueries at={computedAt} entries={[[["shop-info"], shop]]}>
            <div className="flex flex-col gap-3 pt-6 md:flex-row md:items-center">
              <p className="font-medium">Une idée précise ? Contactez la boutique.</p>
              <ContactActions message={ORDER_MESSAGE} primaryLabel="WhatsApp" callLabel="Appeler" row />
            </div>
          </SeedQueries>
        )}

        <QuickCategories />
      </Container>

      <Section className="flex flex-col gap-7">
        <Reveal className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className={HEADING}>Nos bouquets à offrir</h2>
            <p className="mt-1.5 text-muted-foreground">
              Composés à la main, livrés avec soin à Djerba
            </p>
          </div>
          <Link
            href="/bouquets"
            className="flex items-center gap-2 text-[15px] font-medium text-brand-dark transition-colors hover:text-brand"
          >
            Voir toute la collection
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </Reveal>

        <Reveal>
          <SeedQueries
            at={readAt()}
            entries={[
              [bouquetKeys.featured(), featured],
              [["settings"], settings],
            ]}
          >
            <FeaturedBouquets />
          </SeedQueries>
        </Reveal>
      </Section>

      <Section>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {TRUST.map(({ icon: Icon, color, title, text }, index) => (
            <Reveal
              key={title}
              delay={index * 120}
              className="flex flex-col gap-3 rounded-2xl bg-soft p-7"
            >
              <Icon aria-hidden className={`size-7 ${color}`} />
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="text-[15px] leading-relaxed text-muted-foreground">
                {text}
              </p>
            </Reveal>
          ))}
        </div>
      </Section>

      <Section className="flex flex-col gap-7">
        <Reveal>
          <h2 className={HEADING}>{ORDERING_ENABLED ? "Comment ça marche ?" : "Comment commander ?"}</h2>
        </Reveal>
        <ol className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {STEPS.map(({ title, text }, index) => (
            <li key={title}>
              <Reveal delay={index * 120} className="flex items-start gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-dark font-heading text-xl text-white">
                  {index + 1}
                </span>
                <div>
                  <h3 className="mb-1 text-[17px] font-semibold">{title}</h3>
                  <p className="text-[15px] leading-normal text-muted-foreground">
                    {text}
                  </p>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </Section>
    </>
  );
}
