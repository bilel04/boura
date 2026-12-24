import type { Page } from "@playwright/test";
import { BOUQUETS, ORDER_NUMBER, ORDER_TOKEN, SLOT_ID, ZONES } from "./support/api";
import { ORDERING_OPEN } from "./support/env";
import { expect, test } from "./support/test";

// The witness for the whole period the ordering flow is hidden: it must keep
// passing in the open mode until the flow is reopened for real.
test.describe("ordering flow", () => {
  test.skip(!ORDERING_OPEN, "ordering is closed in this run");

  const bouquet = BOUQUETS[0];
  const zone = ZONES[0];

  async function pickDeliveryDate(page: Page, isoDate: string) {
    // Flatpickr owns the field: going through its API is what a click on a
    // calendar day does, without depending on which month is displayed.
    await page.getByPlaceholder("Choisir une date").evaluate((input, date) => {
      (input as HTMLInputElement & { _flatpickr: { setDate(d: string, fire: boolean, format: string): void } })
        ._flatpickr.setDate(date, true, "Y-m-d");
    }, isoDate);
  }

  test("from a product card to the confirmation page", async ({ page, api }) => {
    const deliveryDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    await page.goto("/bouquets");
    const card = page.getByRole("link", { name: bouquet.name });
    await card.hover();
    await card.getByRole("button").first().click();

    const cartLink = page.getByRole("banner").getByRole("link", { name: "Panier" });
    await expect(cartLink).toContainText("1");
    await cartLink.click();

    await expect(page).toHaveURL(/\/panier$/);
    await expect(page.getByText(bouquet.name).first()).toBeVisible();
    await page.getByRole("button", { name: "Passer la commande" }).click();

    await expect(page).toHaveURL(/\/checkout$/);
    await page.locator('input[name="firstName"]').fill("Mohamed");
    await page.locator('input[name="lastName"]').fill("Ben Ahmed");
    await page.locator('input[name="email"]').fill("client@example.com");
    await page.locator('input[name="phone"]').fill("23 345 678");
    await page.getByRole("button", { name: "Suivant" }).click();

    await page.locator('[name="address"]').fill("12 rue des Jasmins");
    await page.locator('select[name="deliveryZone"]').selectOption(zone.name);
    await pickDeliveryDate(page, deliveryDate);
    await page.locator('select[name="slotId"]').selectOption(SLOT_ID);
    await page.getByRole("button", { name: "Suivant" }).click();

    await expect(page.locator('input[name="paymentMethod"]')).toBeChecked();
    await page.getByRole("button", { name: "Suivant" }).click();

    await page.getByRole("button", { name: "Confirmer la commande" }).click();

    await expect(page).toHaveURL(new RegExp(`/order-confirmation/${ORDER_NUMBER}#token=`));
    await expect(page.getByRole("heading", { level: 1, name: "Merci pour votre commande !" })).toBeVisible();

    expect(api.createdOrders).toHaveLength(1);
    expect(api.createdOrders[0]).toMatchObject({
      customerName: "Mohamed Ben Ahmed",
      customerEmail: "client@example.com",
      customerPhone: "23 345 678",
      deliveryType: "LIVRAISON",
      deliveryAddress: "12 rue des Jasmins",
      deliveryZone: zone.name,
      deliveryDate,
      slotId: SLOT_ID,
      clientRequestId: expect.any(String),
      items: [{ productType: "BOUQUET", bouquetId: bouquet.id, bouquetName: bouquet.name, quantity: 1, unitPrice: bouquet.price }],
    });

    // The cart is emptied once the order is placed.
    await expect(page.getByRole("banner").getByRole("link", { name: "Panier" })).toContainText("0");
  });

  test("a buyer abroad can still choose pickup", async ({ page, api }) => {
    await page.goto("/bouquets");
    const card = page.getByRole("link", { name: bouquet.name });
    await card.hover();
    await card.getByRole("button").first().click();
    await page.goto("/checkout");
    await page.locator('input[name="firstName"]').fill("Marie");
    await page.locator('input[name="lastName"]').fill("Durand");
    await page.locator('input[name="email"]').fill("marie@example.com");
    await page.locator('input[name="phone"]').fill("+33 6 12 34 56 78");
    await page.getByRole("button", { name: "Suivant" }).click();

    await page.locator('[name="address"]').fill("12 rue des Jasmins");
    await page.locator('select[name="deliveryZone"]').selectOption(zone.name);
    await pickDeliveryDate(page, new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));
    await page.locator('select[name="slotId"]').selectOption(SLOT_ID);
    await page.getByRole("button", { name: "Suivant" }).click();
    await expect(page.getByText("un numéro tunisien est nécessaire")).toBeVisible();

    await page.locator('input[name="deliveryType"][value="MAGASIN"]').check();
    await page.getByRole("button", { name: "Suivant" }).click();
    await expect(page.locator('input[name="paymentMethod"]')).toBeChecked();
    expect(api.createdOrders).toHaveLength(0);
  });

  test("order tracking finds an order by number and e-mail", async ({ page }) => {
    await page.goto("/order-verify");

    await page.getByRole("main").locator('input[type="text"]').first().fill(ORDER_NUMBER);
    await page.getByRole("main").locator('input[type="email"]').fill("client@example.com");
    await page.getByRole("main").locator('button[type="submit"]').click();

    await expect(page).toHaveURL(new RegExp(`/order-confirmation/${ORDER_NUMBER}#token=`));
    await expect(page.getByText(ORDER_NUMBER).first()).toBeVisible();
  });

  test("an old ?token= link still opens, and the token leaves the address sent to servers", async ({ page }) => {
    const read = page.waitForRequest((request) => request.url().endsWith(`/orders/number/${ORDER_NUMBER}`));
    await page.goto(`/order-confirmation/${ORDER_NUMBER}?token=${ORDER_TOKEN}`);

    expect((await read).headers()["x-tracking-token"]).toBe(ORDER_TOKEN);
    await expect(page).toHaveURL(new RegExp(`/order-confirmation/${ORDER_NUMBER}#token=${ORDER_TOKEN}$`));
    await expect(page.getByText(ORDER_NUMBER).first()).toBeVisible();
  });

  test("the skip link keeps the tracking token", async ({ page }) => {
    await page.goto(`/order-confirmation/${ORDER_NUMBER}#token=${ORDER_TOKEN}`);
    await expect(page.getByText(ORDER_NUMBER).first()).toBeVisible();

    const skip = page.locator('a[href="#main-content"]');
    await skip.focus();
    await skip.press("Enter");

    await expect(page).toHaveURL(new RegExp(`/order-confirmation/${ORDER_NUMBER}#token=${ORDER_TOKEN}$`));
    await page.reload();
    await expect(page.getByText(ORDER_NUMBER).first()).toBeVisible();
  });
});
