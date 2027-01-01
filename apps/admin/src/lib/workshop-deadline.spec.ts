import { describe, expect, it } from "vitest";
import { deadline, urgentOrders } from "./workshop-deadline";

// 10 h 48 à Djerba
const now = new Date("2027-01-04T09:48:00Z");
const order = (slotStart: string | null, status = "CONFIRMED" as "CONFIRMED" | "PREPARING" | "READY" | "CANCELLED", date = "2027-01-04") =>
  ({ slotStart, status, date });

describe("échéances de l’atelier", () => {
  it("isole les deux urgences parmi vingt commandes, la plus en retard d’abord", () => {
    const late = order("09:00", "PREPARING");
    const soon = order("11:00");
    const others = Array.from({ length: 18 }, (_, index) => order("14:00", index % 2 ? "CONFIRMED" : "READY"));
    expect(urgentOrders([soon, ...others, late], now)).toEqual([late, soon]);
  });

  it("dit le retard et le temps restant", () => {
    expect(deadline(order("09:00"), now).left).toBe("Retard de 1 h 48");
    expect(deadline(order("11:00"), now).left).toBe("Reste 12 min");
    expect(deadline(order("11:00", "CONFIRMED", "2027-01-02"), now).left).toBe("Retard de 1 jour");
    expect(deadline(order(null, "CONFIRMED", "2027-01-02"), now).left).toBe("Retard de 2 jours");
  });

  it("ne presse ni une commande prête, ni une annulée, ni un autre jour", () => {
    expect(urgentOrders([order("09:00", "READY"), order("09:00", "CANCELLED"), order("11:00", "CONFIRMED", "2027-01-05"), order(null)], now)).toEqual([]);
  });
});
