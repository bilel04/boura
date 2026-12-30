import { expect, test } from "@playwright/test";
import { availabilityOf, bouquetMessage, fallbackMessage } from "../src/lib/whatsapp-message";

const BOUQUET = { name: "Éclat & Tendresse", slug: "eclat-tendresse", price: 75 };

test("l'état suit l'ordre de priorité", () => {
  expect(availabilityOf({ status: "out_of_stock", price: 0 })).toBe("out_of_stock");
  expect(availabilityOf({ status: "on_order", price: 0 })).toBe("no_price");
  expect(availabilityOf({ status: "on_order", price: 75, deliverableToday: true })).toBe("on_order");
  expect(availabilityOf({ status: "available", price: 75, deliverableToday: true })).toBe("today");
  expect(availabilityOf({ status: "available", price: 75 })).toBe("available");
});

for (const [availability, firstWords] of [
  ["available", "je souhaite demander la disponibilité"],
  ["today", "livré aujourd'hui"],
  ["on_order", "Quel délai prévoir ?"],
  ["out_of_stock", "une alternative"],
  ["no_price", "me donner le prix"],
] as const) {
  test(`message « ${availability} » : phrase, nom, prix, lien`, () => {
    const price = availability === "no_price" ? 0 : BOUQUET.price;
    const [first, ...lines] = bouquetMessage({ ...BOUQUET, price }, availability).split("\n");

    expect(first).toContain(firstWords);
    expect(lines).toEqual([
      BOUQUET.name,
      ...(price ? ["Prix affiché : 75,000 TND"] : []),
      "https://boura.tn/bouquets/eclat-tendresse",
    ]);
  });
}

test("après une panne, seuls le sujet et le message partent", () => {
  expect(fallbackMessage(" Carte ", "Bonjour")).toBe("Bonjour Boura,\nCarte\nBonjour");
});
