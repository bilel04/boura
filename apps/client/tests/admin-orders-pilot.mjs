// Browser acceptance of the admin pilot, using the workspace's existing Playwright installation.
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { mkdir } from "node:fs/promises";

const origin = "http://localhost:3002";
const order = {
  id: "pilot", orderNumber: "BR-TEST-1284", customerName: "Cliente Démo", customerPhone: "20000000",
  customerEmail: "client@example.test", orderSource: "PHONE", deliveryType: "MAGASIN",
  deliveryDate: "2026-12-12", createdAt: "2026-12-09T10:00:00Z", status: "CONFIRMED",
  paymentStatus: "PARTIAL", finalAmount: 185, totalAmount: 185, paidAmount: 80,
  depositAmount: 80, discountAmount: 0, deliveryPrice: 0, items: [],
};
const authApi = createServer((req, res) => {
  if (req.url !== "/api/auth/login" || req.method !== "POST") {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({
    user: { id: "test", email: "admin@example.test", name: "Équipe démo", role: "ADMIN" },
    accessToken: "test-access", refreshToken: "test-refresh",
  }));
});
await new Promise(resolve => authApi.listen(3998, "127.0.0.1", resolve));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const drafts = [];
  const deposits = [];
  let rejectDeposit = false;
  await page.route("**/fixture-api/**", route => {
    const url = new URL(route.request().url());
    let data = [];
    if (url.pathname.endsWith("/admin/orders/draft")) {
      drafts.push(route.request().postDataJSON());
      data = order;
    } else if (url.pathname.endsWith("/payments/deposit")) {
      deposits.push(route.request().postDataJSON());
      if (rejectDeposit) return route.fulfill({ status: 409, json: { message: "Encaissement à vérifier" } });
      data = { id: "payment" };
    } else if (url.pathname.endsWith("/delivery-zones")) {
      data = [{ id: "zone", name: "Houmt Souk", price: 5 }];
    } else if (url.pathname.endsWith("/admin/orders")) {
      const orders = url.searchParams.has("search") ? [] : [order];
      data = { data: orders, total: orders.length, page: 1, limit: 10 };
    } else if (url.pathname.endsWith("/admin/orders/pilot")) {
      data = order;
    }
    return route.fulfill({ json: data });
  });
  await page.goto(origin + "/login");
  await page.locator("#email").fill("admin@example.test");
  await page.locator("#password").fill("Demo-password-123!");
  await page.locator("button[type=submit]").click();
  await page.waitForURL("**/dashboard");
  await page.goto(origin + "/orders");
  await expect(page.getByRole("table").getByText(order.customerName)).toBeVisible();
  await mkdir("pilot-captures", { recursive: true });
  await page.screenshot({ path: "pilot-captures/liste-bureau.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  const card = page.getByRole("link").filter({ hasText: order.customerName });
  await expect(card).toContainText("185,000 TND");
  await page.screenshot({ path: "pilot-captures/liste-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Filtres", exact: true }).click();
  await page.getByRole("textbox", { name: "Rechercher une commande" }).fill("absente");
  await expect(page.getByText("Aucun résultat", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Réinitialiser les filtres" }).click();
  await card.click();
  const summary = page.locator("dl").filter({ hasText: "Acompte reçu" });
  await expect(summary).toContainText("80,000 TND");
  await expect(summary).toContainText("105,000 TND");
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.screenshot({ path: "pilot-captures/detail-acompte-tablette.png", fullPage: true });

  for (const scenario of ["sans acompte", "avec acompte", "échec acompte"]) {
    await page.goto(origin + "/orders");
    await page.getByRole("button", { name: "Créer une réservation" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Nom complet").fill(order.customerName);
    await dialog.getByLabel("Téléphone", { exact: true }).fill(order.customerPhone);
    await dialog.getByRole("button", { name: "Continuer" }).click();
    const delivery = scenario === "avec acompte";
    if (delivery) {
      await dialog.getByLabel("Zone de livraison").selectOption("Houmt Souk");
    } else {
      await dialog.getByLabel("Mode de remise").selectOption("MAGASIN");
    }
    await dialog.getByRole("button", { name: "Demain" }).click();
    await dialog.getByRole("button", { name: "Continuer" }).click();
    await dialog.getByRole("button", { name: "Retour" }).click();
    await expect(dialog.getByLabel("Date prévue")).not.toHaveValue("");
    await dialog.getByRole("button", { name: "Continuer" }).click();
    if (scenario !== "sans acompte") {
      await dialog.getByRole("checkbox").check();
      await dialog.getByLabel("Montant (TND)").fill("50.120");
      await expect(dialog.locator("aside")).toContainText("50,120 TND");
    }
    if (scenario === "avec acompte") {
      await page.screenshot({ path: "pilot-captures/reservation-acompte.png" });
    }
    rejectDeposit = scenario === "échec acompte";
    const before = drafts.length;
    await dialog.getByRole("button", { name: "Créer la réservation" }).click();
    if (rejectDeposit) {
      await expect(dialog.getByRole("alert")).toContainText("Réservation créée");
      await dialog.getByRole("button", { name: "Ouvrir la fiche" }).click();
    }
    await page.waitForURL("**/orders/pilot");
    expect(drafts.length).toBe(before + 1);
    expect(drafts.at(-1)).toMatchObject({ customerPhone: order.customerPhone, deliveryType: delivery ? "LIVRAISON" : "MAGASIN", orderSource: "PHONE" });
    if (delivery) expect(drafts.at(-1).deliveryZone).toBe("Houmt Souk");
  }
  expect(deposits.map(payment => payment.amount)).toEqual([50.120, 50.120]);
} finally {
  await browser.close();
  authApi.close();
}
