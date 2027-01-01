import { describe, expect, it } from "vitest";
import { moneyNow } from "./OrderNow";
import type { Order } from "@/types";

const draft = { status: "DRAFT", paidAmount: 40, finalAmount: 10, items: [] } as unknown as Order;

describe("montant d’une pré-commande", () => {
  it("ne calcule pas de reste tant que les bouquets n’ont pas de prix", () => {
    const money = moneyNow(draft);
    expect(money).toMatchObject({ label: "Acompte encaissé", amount: 40 });
    expect(money.detail).toContain("Prix à fixer");
    expect(money.detail).not.toContain("reste");
  });
});
