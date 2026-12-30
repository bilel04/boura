import { expect, test } from "@playwright/test";
import { priceParam } from "../src/app/bouquets/catalogue-page-params";

test("une tranche bien formée passe", () => {
  for (const range of ["0-59.99", "60-99.99", "100-", "60-60"]) expect(priceParam(range)).toBe(range);
  expect(priceParam(["100-", "0-59.99"])).toBe("100-");
});

test("ce que l'API refuserait est ignoré", () => {
  for (const range of ["100-50", "-60", "-", "abc", ""]) expect(priceParam(range)).toBeUndefined();
  expect(priceParam(undefined)).toBeUndefined();
});
