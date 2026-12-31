"use client";

import { Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { Container } from "@/components/ui/container";

const FIELD_ID = "header-search";
const subscribeNoop = () => () => {};

/**
 * La recherche du téléphone : la loupe ouvre un champ sous le logo.
 * `toggle` va avec les autres boutons de l'en-tête, `field` sur sa propre ligne.
 */
export function useMobileSearch(className: string) {
  const router = useRouter();
  const pathname = usePathname();
  const button = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  // Le champ se ferme quand la page change
  const [openedOn, setOpenedOn] = useState(pathname);
  if (openedOn !== pathname) {
    setOpenedOn(pathname);
    setOpen(false);
  }
  const hydrated = useSyncExternalStore(subscribeNoop, () => true, () => false);

  const show = () => {
    // Le focus dans le même geste, sinon le clavier d'iPhone ne s'ouvre pas
    flushSync(() => setOpen(true));
    input.current?.focus();
  };
  const hide = () => {
    setOpen(false);
    button.current?.focus();
  };

  // Sans JavaScript, la loupe reste un lien vers le catalogue
  const toggle = hydrated ? (
    <button
      ref={button}
      type="button"
      aria-label={open ? "Fermer la recherche" : "Rechercher"}
      aria-expanded={open}
      aria-controls={FIELD_ID}
      onClick={open ? hide : show}
      className={className}
    >
      {open ? <X aria-hidden /> : <Search aria-hidden />}
    </button>
  ) : (
    <Link href="/bouquets" aria-label="Rechercher" className={className}>
      <Search aria-hidden />
    </Link>
  );

  const field = (
    <Container id={FIELD_ID} hidden={!open} className="pb-3.5 md:hidden">
      <form
        action="/bouquets"
        role="search"
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          hide();
        }}
        onSubmit={(event) => {
          event.preventDefault();
          const value = input.current?.value.trim() ?? "";
          setOpen(false);
          router.push(value ? `/bouquets?search=${encodeURIComponent(value)}` : "/bouquets");
        }}
        className="flex h-13 items-center gap-2 rounded-full border border-field bg-surface pr-1 pl-5 focus-within:ring-2 focus-within:ring-brand"
      >
        <input
          ref={input}
          type="search"
          name="search"
          aria-label="Rechercher un bouquet"
          placeholder="Rechercher…"
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-subtle"
        />
        <button
          type="submit"
          aria-label="Lancer la recherche"
          className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-brand text-white"
        >
          <Search aria-hidden className="size-5" />
        </button>
      </form>
    </Container>
  );

  return { toggle, field };
}
