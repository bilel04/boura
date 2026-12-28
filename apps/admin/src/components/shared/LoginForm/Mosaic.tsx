import { cn } from "@/lib/utils";
import Image from "next/image";

// Trois colonnes sur grand écran ; `mobile` range les mêmes photos sur deux lignes de cinq
const COLUMNS = [
  [
    { name: "melange-soleil", mobile: "max-lg:order-1" },
    { name: "champetre", mobile: "max-lg:order-3" },
    { name: "bleu", mobile: "max-lg:order-7" },
  ],
  [
    { name: "roses-rouges", mobile: "max-lg:order-8" },
    { name: "panier", mobile: "max-lg:order-4" },
    { name: "boite-roses", mobile: "max-lg:order-5" },
    { name: "tulle", mobile: "max-lg:order-6" },
  ],
  [
    { name: "gerberas-blancs", mobile: "max-lg:order-2" },
    { name: "roses-pastel", mobile: "max-lg:order-9" },
    { name: "rond-blanc", mobile: "max-lg:order-10" },
  ],
];

/** Les bouquets de la boutique, en décor des écrans de connexion. */
export function Mosaic() {
  return (
    <div
      aria-hidden
      className="grid grid-cols-5 gap-1 rounded-b-3xl bg-[color-mix(in_srgb,var(--secondary-container)_35%,var(--color-herbier-canvas))] p-2 lg:flex lg:min-h-0 lg:gap-3 lg:rounded-none lg:p-4"
    >
      {COLUMNS.map((photos) => (
        <div
          key={photos[0].name}
          className="contents lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:gap-3"
        >
          {photos.map(({ name, mobile }, row) => (
            <div
              key={name}
              className={cn(
                "relative aspect-[2/3] overflow-hidden rounded-lg lg:aspect-auto lg:min-h-0 lg:flex-1 lg:rounded-2xl",
                // L'arche : un rayon égal à la demi-largeur d'une colonne
                row === 0 && "lg:rounded-t-[calc((50vw-3.5rem)/6)]",
                mobile,
              )}
            >
              <Image
                src={`/connexion/${name}.webp`}
                alt=""
                fill
                unoptimized
                loading="eager"
                className="object-cover"
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
