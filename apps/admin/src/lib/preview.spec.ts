import { describe, expect, it } from "vitest";
import { previewData, previewNotes, previewPrice, type PreviewContext, type PreviewSource } from "./preview";

const source: PreviewSource = {
  name: "Champêtre",
  description: "Roses et renoncules.",
  status: "available",
  price: 65,
  compareAtPrice: 85,
  badge: " Vase offert ",
  isFeatured: true,
  sameDayDelivery: false,
  categoryId: "c1",
  colorIds: ["k1"],
  compositions: [{ id: "l1", quantity: 3, name: "Rose", unitPrice: 2.5 }],
  images: ["a.jpg", "a.jpg"],
  photoPending: false,
  createdAt: "2026-01-01T00:00:00Z",
};
const context: PreviewContext = {
  categories: [{ id: "c1", name: "Mariage" }],
  colors: [{ id: "k1", name: "Rose", hex: "#F48FB1" }],
  newBadgeDays: 14,
  sameDayCutoffHour: 14,
  phone: "+216 27 273 760",
  now: new Date("2026-12-31T09:00:00Z"),
};
const notes = (patch: Partial<PreviewSource>, at = context) =>
  previewNotes({ ...source, ...patch }, at).map((note) => note.text);

describe("aperçu d'un bouquet", () => {
  it("retrouve les libellés, sans photo en double", () => {
    const data = previewData(source, context);
    expect(data.bouquet).toMatchObject({
      price: 65,
      badge: "Vase offert",
      category: { name: "Mariage" },
      colors: [{ name: "Rose" }],
      isNew: false,
    });
    expect(data.compareAtPrice).toBe(85);
    expect(data.images).toEqual(["a.jpg"]);
  });

  it("calcule le prix avec la composition, sinon le laisse inconnu", () => {
    expect(previewPrice({ ...source, price: null })).toBe(7.5);
    expect(previewPrice({ ...source, price: undefined, compositions: [] })).toBe(0);
    expect(previewData({ ...source, price: 90 }, context).compareAtPrice).toBeUndefined();
  });

  it("annonce « Nouveau » en création, sauf réglage à zéro", () => {
    const draft = { ...source, createdAt: undefined };
    expect(previewData(draft, context).bouquet.isNew).toBe(true);
    expect(previewData(draft, { ...context, newBadgeDays: 0 }).bouquet.isNew).toBe(false);
  });

  it("n'annonce le jour même qu'avant l'heure limite de Tunis", () => {
    const same = { ...source, sameDayDelivery: true };
    // 12 h 59 puis 14 h à Tunis (UTC+1)
    expect(previewData(same, { ...context, now: new Date("2026-12-31T11:59:00Z") }).bouquet.deliverableToday).toBe(true);
    expect(previewData(same, { ...context, now: new Date("2026-12-31T13:00:00Z") }).bouquet.deliverableToday).toBe(false);
    expect(previewData({ ...same, status: "on_order" }, context).bouquet.deliverableToday).toBe(false);
  });

  it.each([
    [{}, "Visible dans le catalogue et sur sa fiche."],
    [{ status: "on_order" }, "« Sur commande » : absent du catalogue. Sa fiche s’ouvre seulement par un lien direct."],
    [{ status: "out_of_stock" }, "« Rupture » : absent du catalogue. Sa fiche s’ouvre seulement par un lien direct."],
    [{ status: "retired" }, "Retiré : le site n’affiche ni la carte, ni la fiche."],
    [{ photoPending: true }, "Photo pas encore confirmée. Confirmez-la avant d’enregistrer."],
    [{ images: [] }, "Photo manquante : le client voit une fleur à la place."],
    [{ name: " ", description: "" }, "À remplir : le nom, la description."],
    [
      { createdAt: undefined, price: undefined, compositions: [] },
      "Le prix peut encore se calculer à l’étape 2, avec la composition.",
    ],
    [{ sameDayDelivery: true }, "La pastille du jour disparaît après l’heure limite de commande."],
  ] as [Partial<PreviewSource>, string][])("signale %j", (patch, text) => {
    expect(notes(patch)).toContain(text);
  });
});
