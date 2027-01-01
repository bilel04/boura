import { describe, expect, it } from "vitest";
import { depositLabel, orderMention } from "@/lib/order-mention";
import type { Order } from "@/types";

const order = (over: Partial<Order>) =>
  ({ status: "DRAFT", orderSource: "PHONE", paymentStatus: "PENDING", paidAmount: 0, finalAmount: 65, ...over }) as Order;

describe("mention d’une commande dans la liste", () => {
  it("distingue une demande, une réservation avec acompte et une vente encaissée", () => {
    expect(orderMention(order({}))).toBe("Demande à confirmer");
    expect(orderMention(order({ orderSource: "INSTAGRAM" }))).toBe("Demande Instagram à confirmer");
    expect(orderMention(order({ paidAmount: 40 }))).toBe("Réservation à confirmer");
    expect(orderMention(order({ status: "CONFIRMED", orderSource: "MAGASIN", paymentStatus: "PAID" }))).toContain("Vente encaissée");
    expect(orderMention(order({ status: "CANCELLED", orderSource: "MAGASIN", paymentStatus: "PAID" }))).toBeNull();
    expect(orderMention(order({ status: "CONFIRMED", orderSource: "MAGASIN" }))).toBeNull();
  });

  it("n’écrit l’acompte que s’il est partiel", () => {
    expect(depositLabel(order({ paymentStatus: "PARTIAL", paidAmount: 40 }))).toContain("40,000 TND");
    expect(depositLabel(order({ paymentStatus: "PAID", paidAmount: 65 }))).toBeNull();
  });
});
