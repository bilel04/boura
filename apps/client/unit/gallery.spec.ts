import { galleryOf } from "@boura/storefront/bouquet";
import { expect, test } from "@playwright/test";

test("la photo principale répétée dans la galerie n'apparaît qu'une fois", () => {
  expect(galleryOf({ main: "a.jpg", gallery: ["a.jpg"] })).toEqual(["a.jpg"]);
  expect(galleryOf({ main: "a.jpg", gallery: ["b.jpg", "a.jpg"] })).toEqual(["a.jpg", "b.jpg"]);
  expect(galleryOf(undefined)).toEqual([]);
});
