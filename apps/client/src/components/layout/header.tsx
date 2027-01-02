"use client";

import Image from "next/image";
import Link from "next/link";
import { Mail, PackageSearch, Search, Truck } from "lucide-react";
import { Container } from "@/components/ui/container";
import { ORDERING_ENABLED } from "@/lib/features";
import { useShopInfo } from "@/hooks/use-shop-info";
import { phoneHref } from "@/lib/site";
import { cn } from "@/lib/utils";
import { useMobileSearch } from "./header-search";
import { HeaderCart } from "./header-cart";
import { HeaderNav } from "./header-nav";
import { OpeningBar, type OpeningBarData } from "./opening-bar";

const ACTION =
  "relative flex min-h-11 min-w-11 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg px-2.5 py-1.5 text-xs text-foreground transition-colors hover:bg-soft [&_svg]:size-[21px] [&_svg]:text-brand-dark";

export function Header({ opening }: { opening: OpeningBarData }) {
  const shop = useShopInfo();
  const search = useMobileSearch(cn(ACTION, "md:hidden"));
  return (
    <header>
      <div className="flex flex-wrap justify-center gap-x-7 gap-y-1 bg-brand-dark px-5 py-2 text-[13px] text-white/85">
        <span className="flex items-center gap-2">
          <Truck aria-hidden className="size-4" />
          Livraison à Djerba
        </span>
        <span>
          Demande spéciale ? Appelez le{" "}
          <a href={phoneHref(shop.phone)} className="font-semibold whitespace-nowrap text-white">
            {shop.phone}
          </a>
        </span>
      </div>

      {/* Page préparée pendant une panne de l'API : le navigateur retrouve l'annonce */}
      <OpeningBar shop={opening.shop ?? shop} computedAt={opening.computedAt} />

      <Container
        className={cn("flex h-[88px] items-center gap-4 md:gap-10", ORDERING_ENABLED && "max-[419px]:gap-2")}
      >
        <Link href="/" className="shrink-0">
          {/* En commande, quatre actions : le logo leur laisse la place sur petit écran */}
          <Image
            src="/images/logo-carre.webp"
            alt="Boura"
            width={150}
            height={150}
            priority
            className={cn(ORDERING_ENABLED && "max-[419px]:w-24")}
          />
        </Link>

        <form
          action="/bouquets"
          role="search"
          className="hidden h-12 min-w-0 max-w-[560px] flex-1 items-center gap-2.5 rounded-full bg-surface pl-5 pr-1.5 text-subtle md:flex"
        >
          <Search aria-hidden className="size-5 shrink-0" />
          <input
            type="search"
            name="search"
            aria-label="Rechercher un bouquet"
            placeholder="Rechercher un bouquet, une occasion…"
            className="min-w-0 flex-1 bg-transparent text-[15px] text-foreground outline-none placeholder:text-subtle"
          />
          <button
            type="submit"
            className="h-[38px] cursor-pointer rounded-full bg-brand px-4.5 font-medium text-white transition-colors hover:bg-brand-dark"
          >
            Rechercher
          </button>
        </form>

        <div className={cn("ml-auto flex gap-1.5", ORDERING_ENABLED && "max-[419px]:gap-0")}>
          {search.toggle}
          <Link href="/contact" aria-label="Contact" className={ACTION}>
            <Mail aria-hidden />
            <span className="hidden sm:inline">Contact</span>
          </Link>
          {ORDERING_ENABLED && (
            <>
              <Link href="/order-verify" aria-label="Suivre ma commande" className={ACTION}>
                <PackageSearch aria-hidden />
                <span className="hidden sm:inline">Ma commande</span>
              </Link>
              <HeaderCart className={ACTION} />
            </>
          )}
        </div>
      </Container>

      {search.field}

      <HeaderNav />
    </header>
  );
}
