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

export const primaryLabelFor = (availability: Availability) =>
  availability === "out_of_stock"
    ? "Demander une alternative"
    : availability === "no_price"
      ? "Demander le prix"
      : "Demander sur WhatsApp";
