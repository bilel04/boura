"use client";

import { PREVIEW_CHANNEL, type FromPreview, type PreviewData, type PreviewView, type ToPreview } from "@/lib/preview";
import { availabilityOf, primaryLabelFor } from "@boura/storefront/availability";
import { BOUQUET_ACTIONS_ID, BouquetContactView } from "@boura/storefront/bouquet-contact";
import { BOUQUET_PRICE_ID, BouquetFrame, BouquetView } from "@boura/storefront/bouquet-view";
import { Container } from "@boura/storefront/container";
import { ProductCardView } from "@boura/storefront/product-card";
import { StickyContactBarView } from "@boura/storefront/sticky-contact-bar";
import { useOutOfView } from "@boura/storefront/use-out-of-view";
import { usePriceCleared } from "@boura/storefront/use-price-cleared";
import NextImage from "next/image";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { ComponentProps, MouseEvent } from "react";

function tell(type: FromPreview["type"]) {
  const message: FromPreview = { channel: PREVIEW_CHANNEL, type };
  window.parent.postMessage(message, window.location.origin);
}

/** Un lien du site : même apparence, aucune destination. */
function Inert({ children, className, id }: ComponentProps<"a">) {
  return (
    <a id={id} className={className} aria-disabled="true" onClick={() => tell("inactive")}>
      {children}
    </a>
  );
}

/** Les photos sont servies telles quelles : un fichier pas encore envoyé n'a qu'une adresse locale. */
function Photo(props: ComponentProps<typeof NextImage>) {
  return <NextImage {...props} unoptimized />;
}

function Sticky({ data }: { readonly data: PreviewData }) {
  const away = useOutOfView(BOUQUET_ACTIONS_ID);
  const priceCleared = usePriceCleared(BOUQUET_PRICE_ID);
  return (
    <StickyContactBarView
      shown={away && priceCleared}
      primaryLabel={primaryLabelFor(availabilityFrom(data))}
      whatsappHref=""
      phoneHref=""
      anchor={Inert}
    />
  );
}

const availabilityFrom = ({ status, bouquet }: PreviewData) =>
  availabilityOf({ status, price: bouquet.price, deliverableToday: bouquet.deliverableToday });

function Detail({ data }: { readonly data: PreviewData }) {
  return (
    <BouquetFrame name={data.bouquet.name} link={Inert} footer={<Sticky data={data} />}>
      <BouquetView
        bouquet={data.bouquet}
        compareAtPrice={data.compareAtPrice}
        images={data.images}
        link={Inert}
        image={Photo}
        purchase={
          <BouquetContactView
            availability={availabilityFrom(data)}
            phone={data.phone}
            whatsappHref=""
            phoneHref=""
            contactHref=""
            link={Inert}
            anchor={Inert}
          />
        }
      />
    </BouquetFrame>
  );
}

/** La carte à sa largeur dans le catalogue : la grille du site, avec sa colonne de filtres. */
function Card({ data }: { readonly data: PreviewData }) {
  const { bouquet } = data;
  return (
    <Container>
      <div className="grid items-start pt-6 pb-6 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-10">
        <div className="max-lg:hidden" />
        <div className="grid grid-cols-2 gap-5 xl:grid-cols-3">
          <ProductCardView
            name={bouquet.name}
            price={bouquet.price}
            compareAtPrice={data.compareAtPrice}
            badge={bouquet.badge}
            isNew={bouquet.isNew}
            deliverableToday={bouquet.deliverableToday}
            isFeatured={bouquet.isFeatured}
            imageUrl={data.images[0]}
            category={bouquet.category?.name}
            href=""
            link={Inert}
            image={Photo}
          />
        </div>
      </div>
    </Container>
  );
}

const alone = () => window.parent === window;
const never = () => () => {};

export function PreviewScreen() {
  const [shown, setShown] = useState<{ data: PreviewData; view: PreviewView } | null>(null);
  const opened = useSyncExternalStore(never, alone, () => false);

  useEffect(() => {
    function receive(event: MessageEvent<ToPreview>) {
      // Seule la page de l'admin qui affiche ce cadre est écoutée
      if (event.origin !== window.location.origin || event.source !== window.parent) return;
      if (event.data?.channel !== PREVIEW_CHANNEL || event.data.type !== "show") return;
      setShown({ data: event.data.data, view: event.data.view });
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") tell("escape");
    }
    window.addEventListener("message", receive);
    window.addEventListener("keydown", escape);
    if (!alone()) tell("ready");
    return () => {
      window.removeEventListener("message", receive);
      window.removeEventListener("keydown", escape);
    };
  }, []);

  if (opened) return <p className="p-6 text-center">Ouvrez l&rsquo;aperçu depuis un bouquet.</p>;
  if (!shown) return <p role="status" className="p-6 text-center">Chargement de l&rsquo;aperçu…</p>;

  // Aucun clic ne doit partir du cadre, même sur un élément sans adresse
  const stop = (event: MouseEvent) => event.preventDefault();

  return (
    <main onClickCapture={stop}>
      {shown.view === "card" ? <Card data={shown.data} /> : <Detail data={shown.data} />}
    </main>
  );
}
