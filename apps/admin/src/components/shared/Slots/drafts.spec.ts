import type { Slot } from "@/types";
import { describe, expect, it } from "vitest";
import { pendingDays } from "./drafts";

const slot = (id: string, shop: Slot["shop"], weekday: number) => ({ id, shop, weekday, capacity: 8 }) as Slot;

describe("saisies en attente de la semaine type", () => {
  const slots = [slot("a", "MIDOUN", 1), slot("b", "MIDOUN", 1), slot("c", "HOUMT_SOUK", 1)];

  it("nomme le jour et la boutique une seule fois", () => {
    expect(pendingDays(slots, { a: { capacity: 10 }, b: { capacity: 9 } }).map((day) => day.label)).toEqual(["tous les lundis à Midoun"]);
  });

  it("oublie une valeur revenue à l’identique", () => {
    expect(pendingDays(slots, { a: { capacity: 8 }, c: {} })).toEqual([]);
  });
});
