import { BOUQUETS, CATEGORIES } from "./support/api";
import { ORDERING_OPEN } from "./support/env";
import { expect, test } from "./support/test";

// Pages every visitor can reach, whatever the ordering mode.
const PUBLIC_PAGES = [
  { path: "/", heading: "Offrez de la Beauté" },
  { path: "/bouquets", heading: "Nos Bouquets" },
  { path: "/categories", heading: "Nos Catégories" },
  { path: "/contact", heading: "Contactez-nous" },
  { path: "/cgv", heading: "Conditions Générales de Vente" },
  { path: "/livraison", heading: "Livraison" },
  { path: "/politique-de-confidentialite", heading: "Politique de confidentialité" },
];

// Pages of the ordering flow, as they render with an empty cart.
const ORDERING_PAGES = [
  { path: "/panier", heading: "Votre panier est vide" },
  { path: "/checkout", heading: "Votre panier est vide" },
  { path: "/order-verify", heading: "Vérifier ma commande" },
];

test.describe("public pages", () => {
  for (const { path, heading } of PUBLIC_PAGES) {
    test(`${path} renders`, async ({ page }) => {
      const response = await page.goto(path);

      expect(response?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1, name: heading, exact: true })).toBeVisible();
      await expect(page.getByRole("banner")).toBeVisible();
      await expect(page.getByRole("contentinfo")).toBeVisible();
    });
  }

  test("home lists the featured bouquets", async ({ page }) => {
    await page.goto("/");

    for (const bouquet of BOUQUETS.filter((b) => b.isFeatured)) {
      await expect(page.getByRole("heading", { name: bouquet.name })).toBeVisible();
    }
  });

  test("catalogue lists every bouquet", async ({ page }) => {
    await page.goto("/bouquets");

    for (const bouquet of BOUQUETS) {
      await expect(page.getByRole("heading", { name: bouquet.name })).toBeVisible();
    }
  });

  test("categories page lists every category", async ({ page }) => {
    await page.goto("/categories");

    for (const category of CATEGORIES) {
      await expect(page.getByRole("heading", { name: category.name })).toBeVisible();
    }
  });

  test("first visit shows the cookie banner", async ({ browser }) => {
    // A bare context: the shared fixture would dismiss the banner.
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto("/cgv");

    await expect(page.getByRole("dialog", { name: "Gestion des cookies" })).toBeVisible();
    await context.close();
  });
});

test.describe("ordering open", () => {
  test.skip(!ORDERING_OPEN, "ordering is closed in this run");

  for (const { path, heading } of ORDERING_PAGES) {
    test(`${path} renders`, async ({ page }) => {
      const response = await page.goto(path);

      expect(response?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1, name: heading, exact: true })).toBeVisible();
    });
  }

  test("header links to the cart and to order tracking", async ({ page }) => {
    await page.goto("/cgv");
    const header = page.getByRole("banner");

    await expect(header.getByRole("link", { name: "Panier" })).toBeVisible();
    await expect(header.getByRole("link", { name: "Suivre ma commande" })).toBeVisible();
  });
});

// The showcase mode itself is epic E1: these describe what it must do, and
// stay pending until it exists.
test.describe("ordering closed", () => {
  test.skip(ORDERING_OPEN, "ordering is open in this run");
  test.fixme(true, "showcase mode is not implemented yet (E1)");

  for (const path of ["/panier", "/checkout", "/order-verify", "/order-confirmation/BOU-1"]) {
    test(`${path} redirects to the announcement`, async ({ page }) => {
      await page.goto(path);

      await expect(page).toHaveURL(/\/commande-en-ligne$/);
    });
  }

  test("header has no cart and no order tracking", async ({ page }) => {
    await page.goto("/cgv");
    const header = page.getByRole("banner");

    await expect(header.getByRole("link", { name: "Panier" })).toHaveCount(0);
    await expect(header.getByRole("link", { name: "Suivre ma commande" })).toHaveCount(0);
  });

  test("product cards offer no add-to-cart", async ({ page }) => {
    await page.goto("/bouquets");
    const card = page.getByRole("link", { name: BOUQUETS[0].name });

    await expect(card).toBeVisible();
    await expect(card.getByRole("button")).toHaveCount(0);
  });
});
