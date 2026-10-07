import type { Page } from "@playwright/test";
import { BOUQUETS, ORDER_NUMBER, ORDER_TOKEN } from "./support/api";
import { ORDERING_OPEN } from "./support/env";
import { expect, test } from "./support/test";

// Reference captures of every screen. They are the "before" of the redesign:
// a change meant to be invisible must leave them untouched, and a change meant
// to be visible updates them on purpose (pnpm test:visual:update).

const PUBLIC_PAGES: [name: string, path: string][] = [
  ["home", "/"],
  ["bouquets", "/bouquets"],
  ["bouquet", `/bouquets/${BOUQUETS[0].slug}`],
  ["categories", "/categories"],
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

async function capture(page: Page, name: string) {
  // Walk down the page so lazy images start loading, then wait for all of them.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForFunction(
    () => document.fonts.status === "loaded" && Array.from(document.images).every((img) => img.complete),
  );
  await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: true, animations: "disabled" });
}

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
  await page.goto("/cgv");
  await expect(page.getByRole("dialog", { name: "Gestion des cookies" })).toBeVisible();

  await expect(page).toHaveScreenshot("cookie-banner.png", { animations: "disabled" });
  await context.close();
});

test("cookie-preferences", async ({ browser, baseURL }, testInfo) => {
  const context = await browser.newContext({ ...testInfo.project.use, baseURL });
  const page = await context.newPage();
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

  test("checkout", async ({ page }) => {
    await fillCart(page);
    await page.goto("/checkout");
    await capture(page, "checkout-1-informations");

    await page.locator('input[name="firstName"]').fill("Mohamed");
    await page.locator('input[name="lastName"]').fill("Ben Ahmed");
    await page.locator('input[name="email"]').fill("client@example.com");
    await page.locator('input[name="phone"]').fill("23 345 678");
    await page.getByRole("button", { name: "Suivant" }).click();
    await expect(page.locator('select[name="deliveryTime"]')).toBeVisible();
    await capture(page, "checkout-2-livraison");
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
