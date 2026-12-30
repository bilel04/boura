import { expect, test } from "@playwright/test";
import { parseSelection, selectionQuery } from "../src/app/bouquets/catalogue-page-params";

const parse = (query: string) => {
  const params = new URLSearchParams(query);
  return parseSelection((name) => params.get(name));
};

test("lire puis écrire une adresse redonne la même adresse", () => {
  const query =
    "category=amour,mariage&search=rose&prix=60-99.99,100-&couleur=blanc,rose&aujourdhui=1&tri=prix-croissant";
  expect(selectionQuery(parse(query))).toBe(query);
});

test("une même sélection a toujours la même adresse", () => {
  expect(selectionQuery(parse("couleur=rose,blanc,rose&prix=100-,0-59.99"))).toBe(
    "prix=0-59.99,100-&couleur=blanc,rose",
  );
});

test("les valeurs invalides sont ignorées", () => {
  for (const range of ["100-50", "-60", "-", "abc", ""]) expect(parse(`prix=${range}`).priceRanges).toEqual([]);
  expect(selectionQuery(parse("tri=cher&aujourdhui=oui&couleur=<b>&page=3&utm_source=ig"))).toBe("");
});
