import { formatPrice } from "./format";
import { SITE_URL } from "./seo";

/** Ce que la fiche annonce, dans cet ordre de priorité. */
export type Availability = "out_of_stock" | "no_price" | "on_order" | "today" | "available";

export function availabilityOf(bouquet: {
  status?: string;
  price: number;
  deliverableToday?: boolean;
}): Availability {
  if (bouquet.status === "out_of_stock") return "out_of_stock";
  if (!bouquet.price) return "no_price";
  if (bouquet.status === "on_order") return "on_order";
  return bouquet.deliverableToday ? "today" : "available";
}

const FIRST_LINE: Record<Availability, string> = {
  available: "Bonjour Boura, je souhaite demander la disponibilité de ce bouquet :",
  today: "Bonjour Boura, ce bouquet peut-il être livré aujourd'hui ?",
  on_order: "Bonjour Boura, je souhaite commander ce bouquet. Quel délai prévoir ?",
  out_of_stock: "Bonjour Boura, ce bouquet est en rupture. Avez-vous une alternative à me proposer ?",
  no_price: "Bonjour Boura, pouvez-vous me donner le prix de ce bouquet ?",
};

export const ORDER_MESSAGE = "Bonjour Boura, je souhaite commander un bouquet.";
export const DELIVERY_MESSAGE = "Bonjour Boura, une livraison est-elle possible aujourd'hui ?";

export const customOccasionMessage = (occasion: string) =>
  `Bonjour Boura, je souhaite une composition sur mesure pour : ${occasion}.`;

/** Aucun résultat : occasion, filtres, puis la recherche entre guillemets. */
export function searchMessage(filters: string[], search = "") {
  const wanted = [...filters, search.trim() && `« ${search.trim()} »`].filter(Boolean).join(", ");
  return `Bonjour Boura, je cherche un bouquet${wanted ? ` : ${wanted}` : ""}.`;
}

/** Message prêt à envoyer. `price` est le prix affiché ; 0 quand il est inconnu. */
export function bouquetMessage(
  bouquet: { name: string; slug: string; price: number },
  availability: Availability,
) {
  return [
    FIRST_LINE[availability],
    bouquet.name,
    bouquet.price ? `Prix affiché : ${formatPrice(bouquet.price)}` : null,
    `${SITE_URL}/bouquets/${bouquet.slug}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Après une panne du formulaire : jamais l'e-mail ni le téléphone saisis. */
export const fallbackMessage = (subject: string, message: string) =>
  ["Bonjour Boura,", subject.trim(), message.trim()].filter(Boolean).join("\n");

/** La fiche d'un bouquet retiré : la boutique reçoit l'adresse ouverte. */
export const retiredBouquetMessage = (url: string) =>
  `Bonjour Boura, le bouquet de ce lien n'est plus proposé. Avez-vous un bouquet similaire ?\n${url}`;

/** La fiche d'un bouquet en panne. */
export const brokenBouquetMessage = (url: string) =>
  `Bonjour Boura, ce bouquet ne s'affiche pas sur le site. Pouvez-vous m'aider ?\n${url}`;
