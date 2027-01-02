import { describe, expect, it } from "vitest";
import { hasBouquetChanges } from "./bouquet-changes";

const origin = {
  name: "Rosée",
  description: "Un bouquet de saison.",
  categoryId: "c1",
  colorIds: ["rose", "blanc"],
  price: 45,
  badge: "",
  status: "available" as const,
  images: { main: "https://x/a.webp" },
};
const changed = (values: object, lines: { productId: string; quantity: string }[] = []) =>
  hasBouquetChanges(origin, { ...origin, ...values }, lines);

describe("ce qui compte comme une modification", () => {
  it.each([
    ["un champ changé", { name: "Rosée d’hiver" }],
    ["un champ vidé", { description: "" }],
    ["une photo retirée", { images: { main: undefined } }],
    ["une couleur retirée", { colorIds: ["rose"] }],
    ["un interrupteur", { isFeatured: true }],
  ])("%s", (_, values) => expect(changed(values)).toBe(true));

  it("un produit ajouté ou une quantité changée", () => {
    expect(changed({}, [{ productId: "p1", quantity: "1" }])).toBe(true);
    expect(
      hasBouquetChanges({}, {}, [{ productId: "p1", quantity: "2" }]),
    ).toBe(true);
  });

  it.each([
    ["rien", {}],
    ["les mêmes couleurs dans un autre ordre", { colorIds: ["blanc", "rose"] }],
    ["45 et 45.00", { price: "45.00" }],
    ["null ou undefined pour un vide", { badge: undefined, compareAtPrice: null }],
    ["une clé d’image vide", { images: { main: "https://x/a.webp", thumbnail: undefined } }],
  ])("pas %s", (_, values) => expect(changed(values)).toBe(false));
});
