import type { TourOrder } from "@/types";
import { describe, expect, it } from "vitest";
import { review, settle, tourChanges, UNTOUCHED, type Draft } from "./tour-changes";

const order = (id: string, courierId?: string, extra: Partial<TourOrder> = {}): TourOrder => ({
  id, orderNumber: `BR-1-${id}`, slotStart: "11:00", name: "Cliente", zone: "Midoun", bouquets: 1, amountDue: 62,
  isGift: false, status: "READY",
  delivery: courierId ? {
    id: `d-${id}`, courierId, courierName: courierId === "mehdi" ? "Mehdi" : "Karim", status: "ASSIGNED",
    stranded: false, position: 1, failureReason: null, failureNote: null, closedAt: null,
  } : null,
  ...extra,
});

const base = (ids: string[], orders: TourOrder[]) =>
  ({ courierId: "mehdi", ids, orders: Object.fromEntries(orders.map((item) => [item.id, item])) });

const changes = (draft: Draft, orders: TourOrder[]) => tourChanges({
  draft, orders, slotStart: "11:00", courierId: "mehdi", courierName: "Mehdi",
  previous: orders.filter((item) => item.delivery?.courierId === "mehdi" && item.delivery.status === "ASSIGNED").map((item) => item.id),
  free: orders.filter((item) => !item.delivery).map((item) => item.id),
});

describe("tournée modifiée ailleurs", () => {
  const draft: Draft = { ...UNTOUCHED, added: ["C94B"], base: base([], [order("C94B"), order("E7A1")]) };
  const server = [order("C94B", "karim"), order("E7A1", "mehdi", { amountDue: 28 })];

  it("nomme chaque arrêt et son effet sur la somme", () => {
    expect(changes(draft, server).map((item) => [item.kind, item.title, item.text])).toEqual([
      ["taken", "n° C94B · Midoun", "Affectée à Karim sur un autre appareil. Elle sort de votre sélection : − 62,000 TND."],
      ["joined", "n° E7A1 · Midoun", "Ajoutée à Mehdi sur un autre appareil : + 28,000 TND à collecter."],
    ]);
  });

  it("ne demande plus rien une fois chaque arrêt revu", () => {
    let next = draft;
    for (const item of changes(draft, server)) next = review(next, item);
    expect(changes(next, server)).toEqual([]);
    expect(next).toMatchObject({ added: [], foreign: ["E7A1"], reviewed: true });
  });

  it("retire l’arrêt ajouté ailleurs quand on le demande", () => {
    const joined = changes(draft, server)[1];
    const next = review(draft, joined, false);
    expect(next.removed).toEqual(["E7A1"]);
    expect(next.foreign).toBeUndefined();
  });

  it("ne voit pas de conflit quand les deux appareils font le même choix", () => {
    expect(changes(draft, [order("C94B", "mehdi")])).toEqual([]);
    const removed: Draft = { ...UNTOUCHED, removed: ["A"], base: base(["A"], [order("A", "mehdi")]) };
    expect(changes(removed, [order("A")])).toEqual([]);
  });

  it("montre un arrêt remis là-bas après un retrait fait des deux côtés", () => {
    const removed: Draft = { ...UNTOUCHED, removed: ["A"], base: base(["A"], [order("A", "mehdi")]) };
    const next = settle(removed, [], ["A"]);
    expect(changes(next, [order("A", "mehdi")]).map((item) => item.kind)).toEqual(["joined"]);
  });

  it("« Garder » garde aussi un arrêt retiré ici après avoir été ajouté des deux côtés", () => {
    const removed: Draft = { ...UNTOUCHED, removed: ["A"], base: base([], [order("A")]) };
    const server = [order("A", "mehdi")];
    const next = review(removed, changes(removed, server)[0], true);
    expect(next.removed).toEqual([]);
    expect(changes(next, server)).toEqual([]);
  });

  it("dit qu’un livreur est parti avec, sans retirer la somme", () => {
    const left: Draft = { ...UNTOUCHED, sequence: ["A"], base: base(["A"], [order("A", "mehdi")]) };
    const out = order("A", "mehdi");
    out.delivery!.status = "OUT";
    expect(changes(left, [out])[0].text).toBe("Mehdi est déjà parti avec.");
  });
});
