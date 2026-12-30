"use client";

import { Facebook, Instagram, Mail, MapPin, Phone } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { ManageCookiesButton } from "@/components/cookies/manage-cookies-button";
import { Container } from "@/components/ui/container";
import { ORDERING_ENABLED } from "@/lib/features";
import { usePaymentOptions } from "@/hooks/use-payment-options";
import { useShopInfo } from "@/hooks/use-shop-info";
import { phoneHref, SITE } from "@/lib/site";
import { cn } from "@/lib/utils";
import { useSyncExternalStore } from "react";

const LINK = "transition-colors hover:text-white";
const HEADING = "mb-2 font-heading text-lg text-gold-light";
const SOCIAL =
  "flex size-10 items-center justify-center rounded-full bg-white/12 text-white transition-colors hover:bg-white/25";

const subscribeNoop = () => () => {};

export function Footer() {
  const data = useShopInfo();
  // Le pied de page est hors de la page : il peut être rendu par le serveur avant
  // qu'elle place les coordonnées en cache, et repris par le navigateur après.
  // Le premier rendu montre donc les valeurs par défaut des deux côtés.
  const hydrated = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const shop: typeof data = hydrated ? data : SITE;
  // Lu seulement quand le pied de page les affiche, et pas à chaque changement de page
  const payment = usePaymentOptions("", "", { enabled: ORDERING_ENABLED, staleTime: 5 * 60 * 1000 }).data;
  // Virement et mandat seulement si la boutique les a ouverts
  const paymentMeans = [
    "Paiement à la livraison",
    "En boutique",
    payment?.bankTransfer && "Virement bancaire",
    payment?.moneyTransfer && "Mandat",
  ].filter((mean): mean is string => Boolean(mean));
  return (
    <footer
      className={cn(
        "mt-16 text-white/85",
        // En vitrine, le dégradé part du vert foncé : les titres dorés restent lisibles
        ORDERING_ENABLED ? "bg-brand-gradient" : "bg-linear-135 from-brand-dark to-brand-deep",
      )}
    >
      <Container className="flex flex-col gap-10 pt-14 pb-7">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="flex flex-col gap-4">
            <Image src="/images/logo-carre.webp" alt="Boura" width={180} height={180} className="brightness-0 invert" />
            <p className="max-w-[300px] leading-relaxed">
              L&rsquo;art floral à portée de main. Livraison de bouquets frais
              à Djerba.
            </p>
            <div className="flex gap-2.5">
              <a
                href={shop.instagram}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className={SOCIAL}
              >
                <Instagram aria-hidden size={17} />
              </a>
              <a
                href={shop.facebook}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className={SOCIAL}
              >
                <Facebook aria-hidden size={17} />
              </a>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 text-[15px]">
            <h2 className={HEADING}>Boutique</h2>
            <Link href="/bouquets" className={LINK}>
              Tous les bouquets
            </Link>
            <Link href="/categories" className={LINK}>
              Occasions
            </Link>
            {shop.houmtSoukActive === "true" && (
              <Link href="/houmt-souk" className={LINK}>
                Boura Houmt Souk
              </Link>
            )}
          </div>

          <div className="flex flex-col gap-2.5 text-[15px]">
            <h2 className={HEADING}>Aide</h2>
            {ORDERING_ENABLED ? (
              <Link href="/order-verify" className={LINK}>
                Suivre ma commande
              </Link>
            ) : (
              <Link href="/commande-en-ligne" className={LINK}>
                Comment commander ?
              </Link>
            )}
            <Link href="/livraison" className={LINK}>
              Livraison
            </Link>
            <Link href="/contact" className={LINK}>
              Contact
            </Link>
          </div>

          <div className="flex flex-col gap-2.5 text-[15px]">
            <h2 className={HEADING}>Contact</h2>
            <a href={`mailto:${shop.email}`} className={`flex items-center gap-2.5 ${LINK}`}>
              <Mail aria-hidden size={16} />
              {shop.email}
            </a>
            <a href={phoneHref(shop.phone)} className={`flex items-center gap-2.5 ${LINK}`}>
              <Phone aria-hidden size={16} />
              {shop.phone}
            </a>
            <span className="flex items-center gap-2.5">
              <MapPin aria-hidden size={16} />
              Djerba, Tunisie
            </span>
            {ORDERING_ENABLED && (
              <>
                <span className="mt-2 text-[13px] text-white/70">Moyens de paiement</span>
                <div className="flex flex-wrap gap-2 text-xs font-medium">
                  {paymentMeans.map((mean) => (
                    <span key={mean} className="rounded-md bg-white/12 px-2.5 py-1.5">{mean}</span>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        <div
          className={cn(
            "flex flex-wrap justify-between gap-4 border-t border-white/20 pt-5 text-[13px]",
            ORDERING_ENABLED ? "text-white/70" : "text-white",
          )}
        >
          {/* L’année du serveur peut précéder celle du visiteur sur une page préparée à l’avance */}
          <span suppressHydrationWarning>&copy; {new Date().getFullYear()} Boura. Fait avec amour à Djerba</span>
          <span className="flex flex-wrap gap-x-6 gap-y-2">
            {ORDERING_ENABLED && (
              <Link href="/cgv" className={LINK}>
                CGV
              </Link>
            )}
            <Link href="/politique-de-confidentialite" className={LINK}>
              Politique de confidentialité
            </Link>
            <ManageCookiesButton className={LINK} />
          </span>
        </div>
      </Container>
    </footer>
  );
}
