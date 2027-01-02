import type { Page } from "@playwright/test";
import { ORDER_NUMBER, ORDER_TOKEN, SAMPLE_ORDER } from "./support/api";
import { MOCK_API_URL, ORDERING_OPEN } from "./support/env";
import { expect, test } from "./support/test";

// Le suivi reste ouvert en vitrine : ces tests tournent dans les deux modes.
test.describe("order tracking", () => {
  const ORDER = `${MOCK_API_URL}/orders/number/${ORDER_NUMBER}`;
  const track = (page: Page) => page.goto(`/order-confirmation/${ORDER_NUMBER}#token=${ORDER_TOKEN}`);
  const h1 = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });
  const order = (page: Page, change: object) =>
    page.route(ORDER, (route) => route.fulfill({ json: { ...SAMPLE_ORDER, ...change } }));
  const answer = (status: number) => ({ status, json: { statusCode: status, message: ["Refus"] } });

  test("a server error is not a dead link, and retrying needs no e-mail", async ({ page }) => {
    let down = true;
    await page.route(ORDER, (route) => (down ? route.fulfill(answer(500)) : route.fallback()));
    await track(page);
    await expect(h1(page, "Le suivi ne répond pas")).toBeFocused();
    await expect(page.getByRole("main")).toContainText("Votre lien reste valable");
    await expect(page.getByRole("main")).not.toContainText("expiré");

    down = false;
    await page.getByRole("button", { name: "Réessayer" }).click();
    await expect(h1(page, "Commande enregistrée")).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`#token=${ORDER_TOKEN}$`));
  });

  test("offline says so and comes back with the network", async ({ page, context }) => {
    let cut = true;
    await page.route(ORDER, (route) => (cut ? route.abort() : route.fallback()));
    await track(page);
    await expect(h1(page, "Le suivi ne répond pas")).toBeVisible();
    await context.setOffline(true);
    await page.getByRole("button", { name: "Réessayer" }).click();
    await expect(h1(page, "Vous êtes hors ligne")).toBeVisible();

    cut = false;
    await context.setOffline(false);
    await expect(h1(page, "Commande enregistrée")).toBeVisible();
  });

  test("a refused link sends to the e-mail check without showing the order", async ({ page }) => {
    await page.route(ORDER, (route) => route.fulfill(answer(404)));
    await track(page);
    await expect(h1(page, "Ce lien n’ouvre plus le suivi")).toBeFocused();
    await expect(page.getByRole("main")).not.toContainText(SAMPLE_ORDER.customerName);
    await page.getByRole("link", { name: "Vérifier ma commande" }).click();
    await expect(page.locator("#orderNumber")).toHaveValue(ORDER_NUMBER);
  });

  test("missing payment instructions keep the status, and can be asked again", async ({ page }) => {
    await order(page, { status: "AWAITING_PAYMENT", paymentChoice: "BANK_TRANSFER" });
    let down = true;
    await page.route(`${ORDER}/payment`, (route) =>
      down ? route.fulfill(answer(500)) : route.fulfill({ json: { choice: "BANK_TRANSFER", awaiting: true, amountDue: 185, rib: "RIB-TEST", dueAt: null } }));
    await track(page);
    const main = page.getByRole("main");
    await expect(main).toContainText("Les consignes de paiement ne se chargent pas");
    await expect(main).toContainText("Paiement attendu");
    await expect(main.getByRole("list", { name: "Avancement de la commande" })).toBeVisible();

    down = false;
    await main.getByRole("button", { name: "Réessayer" }).click();
    await expect(main).toContainText("RIB-TEST");
    await expect(main).toContainText("Somme à verser");
  });

  test("a received deposit is shown, and no deposit is ever asked", async ({ page }) => {
    await order(page, { status: "AWAITING_PAYMENT", paymentChoice: "BANK_TRANSFER", paidAmount: 30, depositAmount: 30 });
    await track(page);
    const main = page.getByRole("main");
    await expect(main).toContainText("Acompte reçu");
    await expect(main).toContainText("La boutique a reçu votre acompte.");
    await expect(main).toContainText("155,000");
    await expect(main).not.toContainText("Acompte demandé");
  });

  test("a paid order leaves nothing to pay", async ({ page }) => {
    await order(page, { paymentStatus: "PAID", paymentChoice: "BANK_TRANSFER", paidAmount: 185 });
    await track(page);
    await expect(h1(page, "Paiement reçu en entier")).toBeVisible();
    await expect(page.getByRole("main")).toContainText(/Reste à payer\s*0,000/);
  });

  test("a refunded order is not shown as partly paid", async ({ page }) => {
    await order(page, { status: "DELIVERED", paymentStatus: "REFUNDED", paidAmount: 185 });
    await track(page);
    const main = page.getByRole("main");
    await expect(main).toContainText("Remboursé");
    await expect(main).not.toContainText("Payé en partie");
    await expect(main).toContainText(/Reste à payer\s*0,000/);
  });

  test("an order settled while still awaiting asks for no transfer", async ({ page }) => {
    await order(page, { status: "AWAITING_PAYMENT", paymentStatus: "PAID", paymentChoice: "BANK_TRANSFER", paidAmount: 185 });
    await page.route(`${ORDER}/payment`, (route) => route.fulfill({ json: { choice: "BANK_TRANSFER", awaiting: true, amountDue: 0, rib: "RIB-TEST", dueAt: null } }));
    await track(page);
    await expect(h1(page, "Paiement reçu en entier")).toBeVisible();
    await expect(page.getByRole("main")).not.toContainText("RIB-TEST");
    await expect(page.getByRole("main")).not.toContainText("à verser");
  });

  test("retrying the instructions keeps the button and its focus", async ({ page }) => {
    await order(page, { status: "AWAITING_PAYMENT", paymentChoice: "BANK_TRANSFER" });
    let release = () => {};
    const held = new Promise<void>((resolve) => { release = resolve; });
    let calls = 0;
    await page.route(`${ORDER}/payment`, async (route) => {
      if (++calls > 1) await held;
      await route.fulfill(answer(500));
    });
    await track(page);
    const retry = page.getByRole("main").getByRole("button", { name: /Réessayer|Nouvel essai/ });
    await retry.click();
    await expect(retry).toHaveText("Nouvel essai…");
    await expect(retry).toBeFocused();
    release();
    await expect(retry).toHaveText("Réessayer");
    await expect(retry).toBeFocused();
  });

  test("the recipient message carries no price and no buyer", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await order(page, { isGift: true, recipientName: "Leïla" });
    await track(page);
    await page.getByRole("button", { name: "Copier le message" }).click();
    await expect(page.getByRole("button", { name: "Message copié" })).toBeVisible();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toContain("Bonjour Leïla");
    expect(copied).toContain("9 h");
    expect(copied).not.toContain(SAMPLE_ORDER.customerName);
    expect(copied).not.toMatch(/TND|DT\b/);
  });

  test("showcase mode offers bouquets, not more shopping", async ({ page }) => {
    await track(page);
    await expect(page.getByRole("link", { name: ORDERING_OPEN ? "Continuer mes achats" : "Voir les bouquets" })).toBeVisible();
  });

  test("labels reach their fields and empty ones say what is missing", async ({ page }) => {
    await page.goto("/order-verify");
    const main = page.getByRole("main");
    await main.getByText("Numéro de commande", { exact: true }).click();
    await expect(page.locator("#orderNumber")).toBeFocused();
    await main.getByText("E-mail", { exact: true }).click();
    await expect(page.locator("#email")).toBeFocused();

    await page.locator("#email").fill("nadia@");
    await main.getByRole("button", { name: "Vérifier ma commande" }).click();
    await expect(main).toContainText("Indiquez votre numéro de commande");
    await expect(main).toContainText("Adresse e-mail invalide");
    await expect(page.locator("#orderNumber")).toBeFocused();
    await expect(page.locator("#orderNumber")).toHaveAttribute("aria-invalid", "true");
  });

  async function verify(page: Page) {
    await page.goto(`/order-verify?orderNumber=${ORDER_NUMBER}`);
    await page.locator("#email").fill("client@example.com");
    await page.getByRole("main").locator('button[type="submit"]').click();
  }

  for (const [status, title] of [[404, "Aucune commande ne correspond"], [429, "Trop d’essais"], [500, "La vérification ne répond pas"]] as const) {
    test(`a ${status} answer is explained and keeps what was typed`, async ({ page }) => {
      await page.route(`${MOCK_API_URL}/orders/verify`, (route) => route.fulfill(answer(status)));
      await verify(page);
      await expect(page.getByRole("alert").filter({ hasText: title })).toBeFocused();
      await expect(page.locator("#email")).toHaveValue("client@example.com");
    });
  }

  test("a lost connection can be retried with the same entry", async ({ page, context }) => {
    // Le simulacre répond même hors ligne : la requête est coupée avec le réseau
    let cut = true;
    await page.route(`${MOCK_API_URL}/orders/verify`, (route) => (cut ? route.abort() : route.fallback()));
    await page.goto(`/order-verify?orderNumber=${ORDER_NUMBER}`);
    await page.locator("#email").fill("client@example.com");
    await context.setOffline(true);
    await page.getByRole("main").locator('button[type="submit"]').click();
    await expect(page.getByRole("alert").filter({ hasText: "La connexion s’est interrompue" })).toBeVisible();
    cut = false;
    await context.setOffline(false);
    await page.getByRole("button", { name: "Réessayer" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Commande retrouvée" })).toBeFocused();
  });

  for (const width of [320, 390]) {
    test(`tracking fits ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await order(page, { isGift: true, recipientName: "Leïla", status: "AWAITING_PAYMENT", paymentChoice: "BANK_TRANSFER" });
      await track(page);
      await expect(h1(page, "Commande enregistrée")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
    });
  }
});
