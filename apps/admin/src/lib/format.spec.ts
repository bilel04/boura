import { afterEach, describe, expect, it, vi } from "vitest";
import { formatDeliveryDay, formatMoment, formatSeen, initialsOf, uncapitalize } from "./format";

afterEach(() => vi.useRealTimers());

describe("dates des listes", () => {
  it("compte les jours à l’heure de Tunis, même tard le soir", () => {
    vi.useFakeTimers();
    // 23 h 30 le 4 décembre à Tunis
    vi.setSystemTime(new Date("2026-12-04T22:30:00Z"));
    expect(formatDeliveryDay("2026-12-04")).toBe("Aujourd’hui");
    expect(formatDeliveryDay("2026-12-05T00:00:00.000Z")).toBe("Demain, 5 déc.");
    expect(formatDeliveryDay("2026-12-12")).toBe("Sam. 12 déc.");
  });

  it("n’écrit l’année que si elle diffère", () => {
    expect(formatDeliveryDay("2027-01-01", "2026-12-31")).toBe("Demain, 1 janv. 2027");
    expect(formatDeliveryDay("2027-03-06", "2026-12-04")).toBe("Sam. 6 mars 2027");
    expect(formatMoment("2026-12-04T16:42:00Z", "2026-12-04")).toBe("4 déc. 17:42");
    expect(formatMoment("2025-12-31T23:30:00Z", "2026-12-04")).toBe("1 janv. 00:30");
  });

  it("dit une dernière connexion en clair, à l’heure de Tunis", () => {
    expect(formatSeen("2026-12-23T07:02:00Z", "2026-12-23")).toBe("Aujourd’hui 8 h 02");
    expect(formatSeen("2026-12-22T16:30:00Z", "2026-12-23")).toBe("Hier 17 h 30");
    // 23 h à Tunis : encore le 15
    expect(formatSeen("2026-12-15T22:00:00Z", "2026-12-23")).toBe("15 déc. 23 h");
    expect(formatSeen("2025-12-15T17:05:00Z", "2026-12-23")).toBe("15 déc. 2025 18 h 05");
  });
});

describe("initialsOf", () => {
  it("garde au plus deux initiales", () => {
    expect(initialsOf("Amira Ben Salah")).toBe("AB");
    expect(initialsOf("sami")).toBe("S");
  });
});

describe("uncapitalize", () => {
  it("ne touche que la première lettre", () => {
    expect(uncapitalize("Demain, 5 déc.")).toBe("demain, 5 déc.");
  });
});
