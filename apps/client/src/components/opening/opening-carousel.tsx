"use client";

import { ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { useOpening } from "@/hooks/use-opening";
import type { OpeningSettings } from "@/lib/opening";
import { offerTitle, type OpeningOffer } from "@/lib/opening-offers";
import { cn } from "@/lib/utils";

interface Props {
  shop: OpeningSettings;
  computedAt: number;
  offers: OpeningOffer[];
  address: string;
  directions: string;
  /** Photo du bouquet Marina, si elle a été déposée. */
  marinaPhoto?: string;
}

const CARD = "relative flex min-h-[420px] w-full overflow-hidden rounded-[18px] lg:min-h-[400px]";
const TEXT = "relative flex w-full flex-col items-start justify-end gap-4 p-6 lg:justify-center lg:p-12";
const TITLE = "font-heading text-balance text-3xl leading-tight font-semibold lg:max-w-[60%] lg:text-4xl";
const BUTTON =
  "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-6 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current sm:w-auto";
const ARROW =
  "flex size-11 items-center justify-center rounded-full border border-brand bg-white text-brand-dark aria-disabled:border-brand/30 aria-disabled:text-brand-dark/30";

/** Annonces de l'ouverture sur l'accueil : la boutique, puis une carte par offre. */
export function OpeningCarousel({ shop, computedAt, offers, address, directions, marinaPhoto }: Props) {
  const opening = useOpening(shop, computedAt);
  const track = useRef<HTMLUListElement>(null);
  const [current, setCurrent] = useState(0);
  // Après la fermeture du jour J, il n'y a plus rien à mettre en avant
  if (!opening || (opening.state !== "avant" && opening.state !== "jour-j")) return null;

  const slides = [
    { id: "boutique", content: <ShopCard {...{ address, directions }} when={`${opening.date}, de ${opening.start} à ${opening.end}`} /> },
    ...offers.map((offer) => ({
      id: offer.id,
      content: <OfferCard offer={offer} title={offerTitle(offer, opening.date)} marinaPhoto={marinaPhoto} />,
    })),
  ];
  const several = slides.length > 1;
  const last = slides.length - 1;

  const offset = (list: HTMLUListElement, slide: HTMLElement) =>
    slide.offsetLeft - (list.clientWidth - slide.offsetWidth) / 2;

  function goTo(index: number) {
    const list = track.current;
    const slide = list?.children[Math.max(0, Math.min(index, last))] as HTMLElement | undefined;
    if (!list || !slide) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    list.scrollTo({ left: offset(list, slide), behavior: still ? "auto" : "smooth" });
  }

  // La carte la plus proche du centre est la carte courante
  function onScroll() {
    const list = track.current;
    if (!list) return;
    const distances = [...list.children].map((slide) =>
      Math.abs(offset(list, slide as HTMLElement) - list.scrollLeft),
    );
    // Aux deux bouts, la dernière carte ne peut pas toujours être centrée
    const atEnd = list.scrollLeft >= list.scrollWidth - list.clientWidth - 2;
    setCurrent(atEnd ? last : distances.indexOf(Math.min(...distances)));
  }

  return (
    <section
      aria-roledescription={several ? "carrousel" : undefined}
      aria-label="Annonces de l’ouverture"
      className="mx-auto max-w-page pt-6 lining-nums"
    >
      <ul
        ref={track}
        onScroll={several ? onScroll : undefined}
        tabIndex={several ? 0 : undefined}
        className={cn(
          "relative flex px-5",
          several &&
            "snap-x snap-mandatory gap-3 overflow-x-auto [scrollbar-width:none] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand lg:gap-6 lg:px-[8%] [&::-webkit-scrollbar]:hidden",
        )}
      >
        {slides.map((slide, index) => (
          <li key={slide.id} className="flex w-full shrink-0 snap-center">
            {/* Le rôle est à l'intérieur : sur le <li>, il retirerait la carte de la liste */}
            <div
              role={several ? "group" : undefined}
              aria-roledescription={several ? "diapositive" : undefined}
              aria-label={several ? `${index + 1} sur ${slides.length}` : undefined}
              className="flex w-full"
            >
              {slide.content}
            </div>
          </li>
        ))}
      </ul>

      {several && (
        <div className="mt-3 flex items-center justify-center gap-4">
          <button type="button" aria-label="Annonce précédente" aria-disabled={current === 0} onClick={() => goTo(current - 1)} className={ARROW}>
            <ChevronLeft aria-hidden className="size-5" />
          </button>
          <div className="flex gap-2">
            {slides.map((slide, index) => (
              <button
                key={slide.id}
                type="button"
                aria-label={`Annonce ${index + 1} sur ${slides.length}`}
                aria-current={index === current}
                onClick={() => goTo(index)}
                className="flex h-6 min-w-6 items-center justify-center rounded-full"
              >
                <span className={cn("h-2 rounded-full", index === current ? "w-6 bg-brand" : "w-2 bg-muted-foreground/60")} />
              </button>
            ))}
          </div>
          <button type="button" aria-label="Annonce suivante" aria-disabled={current === last} onClick={() => goTo(current + 1)} className={ARROW}>
            <ChevronRight aria-hidden className="size-5" />
          </button>
          <p aria-live="polite" className="sr-only">{`Annonce ${current + 1} sur ${slides.length}`}</p>
        </div>
      )}
    </section>
  );
}

function ShopCard({ address, directions, when }: { address: string; directions: string; when: string }) {
  return (
    <div className={cn(CARD, "bg-brand-dark text-white")}>
      <svg aria-hidden className="absolute right-0 bottom-10 hidden h-28 w-2/5 fill-none stroke-white/30 lg:block">
        <defs>
          <pattern id="opening-sea" width="120" height="36" patternUnits="userSpaceOnUse">
            <path d="M0 18C30 4 30 4 60 18S90 32 120 18" strokeWidth="2" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#opening-sea)" stroke="none" />
      </svg>
      <Image
        src="/images/ouverture/fleurs-brin.webp"
        alt=""
        width={600}
        height={600}
        sizes="(min-width: 1024px) 420px, 60vw"
        className="pointer-events-none absolute top-0 right-0 h-1/2 w-auto object-contain lg:top-auto lg:bottom-0 lg:h-[90%]"
      />
      <div className={TEXT}>
        <p className="font-heading text-5xl leading-[1.05] font-semibold lg:text-7xl">
          Boura
          <br />
          Houmt Souk
        </p>
        <p>
          <span className="block text-lg font-medium text-gold-light first-letter:uppercase">{when}</span>
          {address}
        </p>
        <a href={directions} target="_blank" rel="noopener noreferrer" className={cn(BUTTON, "bg-white text-brand-dark hover:bg-soft")}>
          <MapPin aria-hidden className="size-4" />
          Itinéraire
        </a>
      </div>
    </div>
  );
}

function OfferCard({ offer, title, marinaPhoto }: { offer: OpeningOffer; title: string; marinaPhoto?: string }) {
  const rose = offer.id === "rose";
  const ticket = offer.id === "attention";
  const body = (
    <div className={cn(TEXT, ticket && "rounded-[14px] bg-background")}>
      {!offer.confirmed && (
        <p className="rounded-full border border-dashed border-current px-3 py-1 text-sm">Exemple, à confirmer</p>
      )}
      <p className={TITLE}>{title}</p>
      {ticket && <span aria-hidden className="w-full border-t-2 border-dashed border-gold-dark lg:hidden" />}
      <Link href="/houmt-souk" className={cn(BUTTON, rose ? "bg-white text-rose hover:bg-soft" : "bg-brand text-white hover:bg-brand-dark")}>
        Découvrir la boutique
      </Link>
    </div>
  );

  // Le billet : un cadre doré autour du texte
  if (ticket) {
    return (
      <div className={cn(CARD, "bg-gold-light p-4 text-brand-dark lg:p-8")}>
        {body}
        <div className="pointer-events-none absolute inset-y-8 right-8 hidden w-1/4 items-center justify-center border-l-2 border-dashed border-gold-dark lg:flex">
          <Image src="/images/logo-boura.webp" alt="" width={220} height={110} className="h-auto w-36 lg:w-44" />
        </div>
      </div>
    );
  }

  return (
    <div className={cn(CARD, rose ? "bg-rose text-white" : "bg-soft text-brand-dark")}>
      {rose && (
        <Image
          src="/images/ouverture/rose-blanche.webp"
          alt=""
          width={500}
          height={500}
          sizes="(min-width: 1024px) 320px, 50vw"
          className="pointer-events-none absolute top-4 right-4 h-[38%] w-auto object-contain lg:top-1/2 lg:right-16 lg:h-[75%] lg:-translate-y-1/2"
        />
      )}
      {offer.id === "marina" && marinaPhoto && (
        <div className="absolute top-6 right-6 h-[42%] w-2/5 overflow-hidden rounded-t-full rounded-b-2xl lg:top-8 lg:right-12 lg:h-[84%] lg:w-1/3">
          <Image src={marinaPhoto} alt="Le bouquet Marina" fill sizes="(min-width: 1024px) 400px, 40vw" className="object-cover" />
        </div>
      )}
      {body}
    </div>
  );
}
