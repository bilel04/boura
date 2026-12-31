"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useOpening } from "@/hooks/use-opening";
import type { Opening, OpeningSettings } from "@/lib/opening";
import { cn } from "@/lib/utils";

export interface OpeningBarData {
  shop: OpeningSettings | null;
  /** Heure du rendu serveur, pour un premier rendu identique dans le navigateur. */
  computedAt: number;
}

// La page de la boutique dit déjà tout ; le parcours de commande ne se disperse pas
const HIDDEN_ON = ["/houmt-souk", "/panier", "/checkout", "/order-verify", "/order-confirmation"];

function content({ state, days, date, end }: Opening) {
  if (state === "avant") {
    return {
      highlight: `J-${days}`,
      spoken: `Dans ${days} jour${days > 1 ? "s" : ""}.`,
      message: `Boura Houmt Souk ouvre le ${date} à la Marina`,
    };
  }
  if (state === "jour-j") {
    return { highlight: "C’est aujourd’hui !", message: `Nous vous attendons jusqu’à ${end}` };
  }
  return { message: "Nouvelle boutique à la Marina Houmt Souk" };
}

/** Annonce de l'ouverture : complète sur l'accueil, sur une ligne ailleurs. */
export function OpeningBar({ shop, computedAt }: OpeningBarData) {
  const pathname = usePathname();
  const opening = useOpening(shop, computedAt);
  const hidden = HIDDEN_ON.some((path) => pathname === path || pathname.startsWith(`${path}/`));
  if (!opening || opening.state === "fini" || hidden) return null;

  const full = pathname === "/";
  const { highlight, spoken, message } = content(opening);
  // « J-5 » tient sur la ligne du haut ; « C'est aujourd'hui ! » est un titre
  const counter = opening.state === "avant";

  return (
    <aside
      aria-label="Ouverture de Boura Houmt Souk"
      className={cn("relative overflow-hidden bg-rose text-white lining-nums", full && "pb-2.5")}
    >
      {full && (
        <>
          <Flowers className="top-0 right-0 w-32 min-[360px]:w-44 sm:w-56 lg:w-64" />
          <Flowers className="top-0 left-0 hidden w-64 -scale-x-100 lg:block" />
        </>
      )}

      <div
        className={cn(
          "relative mx-auto flex max-w-page px-5",
          full
            ? "flex-col items-start gap-3 py-5 lg:min-h-40 lg:flex-row lg:items-center lg:justify-center lg:gap-10"
            : "flex-wrap items-center justify-center gap-x-4 gap-y-1 py-1.5 text-center",
        )}
      >
        {highlight && (
          <p
            className={cn(
              "font-heading text-gold-light",
              !full && "text-lg",
              full && counter && "text-7xl leading-none lg:text-8xl",
              full && !counter && "max-w-60 text-4xl leading-tight sm:max-w-none lg:text-5xl",
            )}
          >
            <span aria-hidden={spoken ? true : undefined}>{highlight}</span>
            {spoken && <span className="sr-only">{spoken}</span>}
          </p>
        )}

        <p
          className={cn(
            "font-heading text-balance",
            full ? "max-w-72 text-2xl leading-tight sm:max-w-md lg:text-[1.7rem]" : "text-[15px]",
          )}
        >
          {message}
        </p>

        <Link
          href="/houmt-souk"
          className={cn(
            "inline-flex min-h-11 shrink-0 items-center rounded-full font-body font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
            full
              ? "bg-white px-6 text-rose transition-colors hover:bg-soft"
              : "px-2 text-sm underline underline-offset-4",
          )}
        >
          Découvrir la boutique
        </Link>
      </div>

      {full && <Wave />}
    </aside>
  );
}

function Flowers({ className }: { className: string }) {
  return (
    <Image
      src="/images/ouverture/fleurs-angle.webp"
      alt=""
      width={1536}
      height={1300}
      sizes="256px"
      className={cn("pointer-events-none absolute h-auto", className)}
    />
  );
}

// Le bord ondulé prend la couleur du fond de l'en-tête, placé juste en dessous
function Wave() {
  return (
    <svg aria-hidden className="absolute bottom-0 left-0 h-2.5 w-full fill-background">
      <defs>
        <pattern id="opening-wave" width="80" height="10" patternUnits="userSpaceOnUse">
          <path d="M0 10V6C20 6 20 0 40 0S60 6 80 6V10Z" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#opening-wave)" />
    </svg>
  );
}
