import { describe, expect, it } from "vitest";
import { EMPTY_ORDER_LIST, orderListQuery, parseOrderList } from "./order-list";

describe("adresse de la liste des commandes", () => {
  it("relit ce qu’elle écrit", () => {
    const state = {
      search: "amira ben",
      criteria: { status: "PENDING", paymentStatus: "PARTIAL", delivery: "today", refundPending: true, toDeliver: true, shop: "MIDOUN" },
      page: 3,
    } as const;
    expect(parseOrderList(new URLSearchParams(orderListQuery(state)))).toEqual(state);
  });

  it("reste vide sans filtre et ignore les valeurs inconnues", () => {
    expect(orderListQuery(EMPTY_ORDER_LIST)).toBe("");
    expect(parseOrderList(new URLSearchParams("status=AUTRE&delivery=hier&shop=x&page=-2"))).toEqual(EMPTY_ORDER_LIST);
  });
});
