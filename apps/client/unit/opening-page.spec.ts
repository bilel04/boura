import { expect, test } from "@playwright/test";
import { openingIcs } from "../src/lib/opening-ics";
import { OPENING_OFFERS, offerTitle, visibleOffers } from "../src/lib/opening-offers";
import { localBusinesses } from "../src/lib/structured-data";
import { SITE } from "../src/lib/site";

test("l'événement d'agenda est en UTC, avec des lignes de 75 octets au plus", () => {
  const ics = openingIcs({
    date: "2027-01-10",
    start: "11:00",
    end: "17:00",
    address: "Boulevard de l’Environnement, Marina Houmt Souk, Djerba, Tunisie",
    url: "https://boura.tn/houmt-souk",
    stamp: Date.parse("2027-01-05T12:00:00Z"),
  });

  expect(ics).toContain("DTSTART:20270110T100000Z\r\n");
  expect(ics).toContain("DTEND:20270110T160000Z\r\n");
  expect(ics.replace(/\r\n /g, "")).toContain(
    "LOCATION:Boulevard de l’Environnement\\, Marina Houmt Souk\\, Djerba\\, Tunisie",
  );
  for (const line of ics.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
});

test("aucune offre non confirmée en production", () => {
  expect(visibleOffers(true).every((offer) => offer.confirmed)).toBe(true);
  expect(visibleOffers(false)).toHaveLength(OPENING_OFFERS.length);
});

test("les moteurs de recherche ne voient la seconde boutique qu'à son ouverture", () => {
  const shop = {
    ...SITE,
    houmtSoukActive: "true",
    houmtSoukAddress: "Marina Houmt Souk",
    houmtSoukOpeningDate: "2027-01-10",
    houmtSoukOpeningStart: "11:00",
  };
  const names = (local: string) =>
    localBusinesses(shop, Date.parse(`${local}+01:00`))["@graph"].map((business) => business.name);

  expect(names("2027-01-10T10:59:00")).toEqual(["Boura"]);
  expect(names("2027-01-10T11:00:00")).toEqual(["Boura", "Boura Houmt Souk"]);
});

test("le titre d’une offre suit la date réglée", () => {
  const rose = OPENING_OFFERS.find((offer) => offer.id === "rose")!;
  expect(offerTitle(rose, "mardi 12 janvier")).toBe("Une rose offerte à chaque visiteur le 12 janvier");
});
