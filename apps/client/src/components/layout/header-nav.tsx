"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Container } from "@/components/ui/container";
import { useCategories } from "@/hooks/use-categories";
import { ORDERING_ENABLED } from "@/lib/features";
import { occasionHref } from "@/lib/occasions";
import { cn } from "@/lib/utils";

const LINK =
  "border-b-[3px] border-transparent py-3.5 whitespace-nowrap text-foreground transition-colors hover:border-gold hover:text-brand-dark focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand aria-[current=page]:border-brand-dark aria-[current=page]:font-semibold aria-[current=page]:text-brand-dark";

const subscribeNoop = () => () => {};

// Place laissée à la flèche quand le ruban se cale sur un lien
const ARROW = 64;

// One link per category of the catalogue. On a narrow screen the row scrolls
// sideways instead of folding into a menu.
export function HeaderNav() {
  // L'adresse n'est connue que dans le navigateur : le ruban s'affiche sans attendre
  return (
    <Suspense fallback={<Ribbon />}>
      <CurrentRibbon />
    </Suspense>
  );
}

function CurrentRibbon() {
  const pathname = usePathname();
  const occasion = useSearchParams().get("category");
  return <Ribbon pathname={pathname} occasion={occasion} />;
}

function Ribbon({ pathname, occasion }: { pathname?: string; occasion?: string | null }) {
  const { data } = useCategories();
  // La frontière peut s'hydrater après l'arrivée de la liste : le premier rendu
  // reste celui du serveur, sans les occasions
  const hydrated = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const categories = hydrated ? data : undefined;
  const ribbon = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ left: false, right: false });

  const measure = useCallback(() => {
    const row = ribbon.current;
    if (!row) return;
    const left = row.scrollLeft > 1;
    const right = row.scrollLeft + row.clientWidth < row.scrollWidth - 1;
    setMore((previous) => (previous.left === left && previous.right === right ? previous : { left, right }));
  }, []);

  useEffect(() => {
    const row = ribbon.current;
    if (!row) return;
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    for (const child of row.children) observer.observe(child);
    return () => observer.disconnect();
  }, [measure, categories]);

  // La rubrique en cours vient dans la vue, sans animation ni défilement de la page
  useEffect(() => {
    const row = ribbon.current;
    const current = [...(row?.querySelectorAll<HTMLElement>('[aria-current="page"]') ?? [])].find(
      (link) => link.offsetParent,
    );
    if (!row || !current) return;
    const bounds = row.getBoundingClientRect();
    const link = current.getBoundingClientRect();
    if (link.left < bounds.left || link.right > bounds.right - ARROW) {
      row.scrollLeft += link.left - bounds.left - ARROW;
    }
  }, [pathname, occasion, categories]);

  const scroll = (direction: 1 | -1) => {
    const row = ribbon.current;
    if (!row) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollBy({ left: direction * row.clientWidth * 0.7, behavior: reduced ? "auto" : "smooth" });
  };

  const current = (active: boolean) => (active ? ("page" as const) : undefined);
  const allBouquets = pathname === "/bouquets" && !occasion;
  const allOccasions = pathname === "/categories";
  const howTo = current(pathname === "/commande-en-ligne");

  return (
    <nav aria-label="Navigation principale" className="relative border-y border-foreground/10">
      <Container
        ref={ribbon}
        onScroll={measure}
        className="flex scroll-px-16 gap-4 overflow-x-auto no-scrollbar text-sm font-medium md:gap-8"
      >
        <Link
          href="/categories"
          aria-label="Toutes les occasions"
          aria-current={current(allOccasions)}
          className={cn(LINK, "min-w-11 text-center md:hidden")}
        >
          Toutes
        </Link>
        <Link href="/bouquets" aria-current={current(allBouquets)} className={LINK}>
          Tous les bouquets
        </Link>
        {/* Deux liens, un seul affiché : l'ordre de lecture suit l'ordre visible */}
        {!ORDERING_ENABLED && (
          <Link href="/commande-en-ligne" aria-current={howTo} className={cn(LINK, "md:hidden")}>
            Comment commander ?
          </Link>
        )}
        {categories?.map((category) => (
          <Link
            key={category.id}
            href={occasionHref(category)}
            aria-current={current(
              pathname === occasionHref(category) || (pathname === "/bouquets" && occasion === category.slug),
            )}
            className={LINK}
          >
            {category.name}
          </Link>
        ))}
        {/* Sur téléphone, « Toutes » porte déjà la rubrique active */}
        <Link href="/categories" className={cn(LINK, "md:hidden")}>
          Toutes les occasions
        </Link>
        <Link href="/categories" aria-current={current(allOccasions)} className={cn(LINK, "hidden md:block")}>
          Toutes les occasions
        </Link>
        {!ORDERING_ENABLED && (
          <Link
            href="/commande-en-ligne"
            aria-current={howTo}
            className={cn(LINK, "hidden text-brand-dark md:ml-auto md:block")}
          >
            Comment commander ?
          </Link>
        )}
      </Container>
      {more.left && <Arrow side="left" onClick={() => scroll(-1)} />}
      {more.right && <Arrow side="right" onClick={() => scroll(1)} />}
    </nav>
  );
}

/** Pour le doigt et la souris : au clavier, Tab parcourt déjà tous les liens. */
function Arrow({ side, onClick }: { side: "left" | "right"; onClick: () => void }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-y-0 flex w-16 items-center from-background from-55% to-transparent md:hidden",
        side === "left" ? "left-0 justify-start bg-linear-to-r pl-1.5" : "right-0 justify-end bg-linear-to-l pr-1.5",
      )}
    >
      <button
        type="button"
        tabIndex={-1}
        data-arrow={side}
        onClick={onClick}
        className="pointer-events-auto flex size-8 cursor-pointer items-center justify-center rounded-full border border-border bg-surface text-brand-dark before:absolute before:size-11"
      >
        <Icon className="size-4" />
      </button>
    </div>
  );
}
