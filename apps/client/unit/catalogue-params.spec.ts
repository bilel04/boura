import { expect, test } from "@playwright/test";
import { catalogueAddress, parseSelection, selectionQuery } from "../src/app/bouquets/catalogue-page-params";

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

test("un slug saisi à la main dans l'admin est gardé", () => {
  expect(parse("category=fete_meres,f%C3%AAte").categories).toEqual(["fete_meres", "fête"]);
});

test("une adresse à une seule occasion est marquée contre la redirection", () => {
  expect(catalogueAddress("/bouquets", parse("category=mariage"))).toBe("/bouquets?category=mariage&liste=1");
  for (const query of ["category=amour,mariage", "category=mariage&search=rose", "prix=100-"]) {
    expect(catalogueAddress("/bouquets", parse(query))).toBe(`/bouquets?${query}`);
  }
});
