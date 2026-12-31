import type { Page } from "@playwright/test";
import { BOUQUETS, CATEGORIES, ORDER_NUMBER, ORDER_TOKEN, SLOT_ID, ZONES } from "./support/api";
import { capture, captureScreen, VISUAL_NOW } from "./support/capture";
import { ORDERING_OPEN } from "./support/env";
import { expect, test } from "./support/test";

// Reference captures of every screen, one set per ordering mode: a change meant
// to be invisible must leave them untouched, and a change meant to be visible
// updates them on purpose (pnpm test:visual:update).

const PUBLIC_PAGES: [name: string, path: string][] = [
  ["home", "/"],
  ["bouquets", "/bouquets"],
  ["bouquet", `/bouquets/${BOUQUETS[0].slug}`],
  ["categories", "/categories"],
  ["occasion", `/occasions/${CATEGORIES[0].slug}`],
  ["contact", "/contact"],
  ["cgv", "/cgv"],
  ["livraison", "/livraison"],
  ["politique-de-confidentialite", "/politique-de-confidentialite"],
];

const CART = [
  {
    id: "b1-e2e",
    bouquetId: BOUQUETS[0].id,
    name: BOUQUETS[0].name,
    price: BOUQUETS[0].price,
    imageUrl: BOUQUETS[0].images?.main,
    slug: BOUQUETS[0].slug,
    quantity: 2,
  },
];

async function fillCart(page: Page) {
  await page.addInitScript((items) => localStorage.setItem("boura-cart", JSON.stringify(items)), CART);
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(VISUAL_NOW);
});

for (const [name, path] of PUBLIC_PAGES) {
  test(name, async ({ page }) => {
    await page.goto(path);
    await capture(page, name);
  });
}

test("cookie-banner", async ({ browser, baseURL }, testInfo) => {
  // A bare context: the shared fixture would dismiss the banner.
  const context = await browser.newContext({ ...testInfo.project.use, baseURL });
  const page = await context.newPage();
  await page.clock.setFixedTime(VISUAL_NOW);
  await page.goto("/cgv");
  await expect(page.getByRole("dialog", { name: "Gestion des cookies" })).toBeVisible();

  await expect(page).toHaveScreenshot("cookie-banner.png", { animations: "disabled" });
  await context.close();
});

test("cookie-preferences", async ({ browser, baseURL }, testInfo) => {
  const context = await browser.newContext({ ...testInfo.project.use, baseURL });
  const page = await context.newPage();
  await page.clock.setFixedTime(VISUAL_NOW);
  await page.goto("/cgv");
  await page.getByRole("button", { name: "Personnaliser" }).click();
  await expect(page.getByRole("dialog", { name: "Préférences cookies" })).toBeVisible();

  await expect(page).toHaveScreenshot("cookie-preferences.png", { animations: "disabled" });
  await context.close();
});

test("not-found", async ({ page }) => {
  await page.goto("/cette-page-n-existe-pas");
  await capture(page, "not-found");
});

test("comment-commander", async ({ page }) => {
  test.skip(ORDERING_OPEN, "page de la vitrine");
  await page.goto("/commande-en-ligne");
  await capture(page, "comment-commander");
});

test.describe("navigation mobile", () => {
  test.beforeEach(({ isMobile }) => {
    test.skip(!isMobile, "en-tête du téléphone");
  });

  test("navigation", async ({ page }) => {
    await page.goto("/bouquets");
    await captureScreen(page, "navigation");
  });

  test("recherche", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Rechercher", exact: true }).click();
    await captureScreen(page, "navigation-recherche");
  });
});

test.describe("ordering screens", () => {
  test.skip(!ORDERING_OPEN, "ordering is closed in this run");

  test("panier-vide", async ({ page }) => {
    await page.goto("/panier");
    await capture(page, "panier-vide");
  });

  test("panier", async ({ page }) => {
    await fillCart(page);
    await page.goto("/panier");
    await capture(page, "panier");
  });

  test("panier à 320 px", async ({ page, isMobile }) => {
    test.skip(!isMobile, "téléphone");
    await page.setViewportSize({ width: 320, height: 700 });
    await fillCart(page);
    await page.goto("/panier");
    await capture(page, "panier-320");
  });

  test("checkout", async ({ page }) => {
    const next = () => page.getByRole("button", { name: "Continuer" }).click();
    await fillCart(page);
    await page.goto("/checkout");
    await capture(page, "checkout-1-informations");

    await page.getByRole("radio", { name: /Pour moi/ }).check();
    await next();
    await expect(page.getByText("Étape 2 sur 4")).toBeVisible();
    await page.locator('select[name="deliveryZone"]').selectOption(ZONES[0].name);
    await page.locator('[name="address"]').fill("12 rue des Jasmins");
    await page.locator('[data-date="2026-12-18"]').click();
    await page.locator(`input[name="slotId"][value="${SLOT_ID}"]`).check();
    await capture(page, "checkout-2-livraison");

    await next();
    await page.locator('input[name="name"]').fill("Mohamed Ben Ahmed");
    await page.locator('input[name="email"]').fill("client@example.com");
    await page.locator('input[name="phone"]').fill("23 345 678");
    await capture(page, "checkout-3-coordonnees");

    await next();
    await expect(page.getByText("Étape 4 sur 4")).toBeVisible();
    await capture(page, "checkout-4-recapitulatif");
  });

  test("order-verify", async ({ page }) => {
    await page.goto("/order-verify");
    await capture(page, "order-verify");
  });

  test("order-confirmation", async ({ page }) => {
    await page.goto(`/order-confirmation/${ORDER_NUMBER}?token=${ORDER_TOKEN}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await capture(page, "order-confirmation");
  });
});
