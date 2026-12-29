import { hourLines } from "../src/lib/format";
import { expect, test } from "@playwright/test";
import { opening, previewTime } from "../src/lib/opening";

const SHOP = {
  houmtSoukActive: "true",
  houmtSoukOpeningDate: "2027-01-10",
  houmtSoukOpeningStart: "11:00",
  houmtSoukOpeningEnd: "17:00",
};

/** Heure de Tunis, UTC+1 toute l'année. */
const tunis = (local: string) => Date.parse(`${local}+01:00`);

const CASES = [
  ["2027-01-05T00:00", "avant", 5],
  ["2027-01-09T23:59", "avant", 1],
  ["2027-01-10T00:00", "jour-j", 0],
  ["2027-01-10T16:59", "jour-j", 0],
  ["2027-01-10T17:00", "apres", 0],
  ["2027-01-11T12:00", "apres", 0],
  ["2027-01-31T23:59", "apres", 0],
  ["2027-02-01T00:00", "fini", 0],
] as const;

for (const zone of ["Africa/Tunis", "Europe/Paris", "America/New_York", "Asia/Tokyo"]) {
  test(`états avec un appareil réglé sur ${zone}`, () => {
    const previous = process.env.TZ;
    process.env.TZ = zone;
    try {
      for (const [local, state, days] of CASES) {
        expect(opening(SHOP, tunis(local)), local).toMatchObject({ state, days });
      }
    } finally {
      if (previous === undefined) delete process.env.TZ;
      else process.env.TZ = previous;
    }
  });
}

test("les textes suivent les réglages", () => {
  expect(opening(SHOP, tunis("2027-01-05T12:00"))).toMatchObject({
    date: "dimanche 10 janvier",
    shortDate: "10/01",
    start: "11 h",
    end: "17 h",
  });

  const postponed = {
    ...SHOP,
    houmtSoukOpeningDate: "2027-01-16",
    houmtSoukOpeningStart: "10:00",
    houmtSoukOpeningEnd: "20:00",
  };
  expect(opening(postponed, tunis("2027-01-10T18:00"))).toMatchObject({
    state: "avant",
    days: 6,
    date: "samedi 16 janvier",
    shortDate: "16/01",
    start: "10 h",
    end: "20 h",
  });
});

test("le premier du mois s'écrit « 1er »", () => {
  const shop = { ...SHOP, houmtSoukOpeningDate: "2027-02-01" };
  expect(opening(shop, tunis("2027-01-20T12:00"))?.date).toBe("lundi 1er février");
});

test("rien à annoncer sans boutique proposée ni réglages", () => {
  const now = tunis("2027-01-05T12:00");
  expect(opening({ ...SHOP, houmtSoukActive: "false" }, now)).toBeNull();
  expect(opening(null, now)).toBeNull();
  expect(opening({ houmtSoukActive: "true" }, now)).toBeNull();
});

test("l'aperçu force un état en développement seulement", () => {
  const now = tunis("2026-12-29T12:00");
  for (const state of ["avant", "jour-j", "apres", "fini"]) {
    const forced = previewTime(`?ouverture=${state}`, SHOP, now, false);
    expect(opening(SHOP, forced)?.state).toBe(state);
  }
  expect(previewTime("?ouverture=apres", SHOP, now, true)).toBe(now);
  expect(previewTime("?ouverture=toString", SHOP, now, false)).toBe(now);
  expect(previewTime("", SHOP, now, false)).toBe(now);
});

test("les horaires gardent le dimanche, sur une ligne comme sur deux", () => {
  const expected = [
    ["Lundi – samedi", "10h – 20h"],
    ["dimanche", "11h – 17h"],
  ];
  expect(hourLines("Lundi – samedi : 10h – 20h ; dimanche : 11h – 17h")).toEqual(expected);
  expect(hourLines("Lundi – samedi : 10h – 20h\r\ndimanche : 11h – 17h\n")).toEqual(expected);
  expect(hourLines("Fermé le lundi")).toEqual([["Fermé le lundi", ""]]);
});
