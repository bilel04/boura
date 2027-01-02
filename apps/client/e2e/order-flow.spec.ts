import type { Page } from "@playwright/test";
import { BOUQUETS, ORDER_NUMBER, ORDER_TOKEN, SAMPLE_ORDER, SLOT_ID, ZONES } from "./support/api";
import { MOCK_API_URL, ORDERING_OPEN } from "./support/env";
import { expect, test } from "./support/test";

// The witness for the whole period the ordering flow is hidden: it must keep
// passing in the open mode until the flow is reopened for real.
test.describe("ordering flow", () => {
  test.skip(!ORDERING_OPEN, "ordering is closed in this run");

  const bouquet = BOUQUETS[0];
  const zone = ZONES[0];

  const inThreeDays = () => new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  async function addToCart(page: Page) {
    await page.goto("/bouquets");
    const card = page.getByRole("link", { name: bouquet.name });
    await card.hover();
    await card.getByRole("button").first().click();
    await expect(page.getByRole("banner").getByRole("link", { name: "Panier" })).toContainText("1");
  }

  const next = (page: Page) => page.getByRole("button", { name: "Continuer" }).click();
  const step = (page: Page, number: number) => expect(page.getByText(`Étape ${number} sur 4`)).toBeVisible();

  async function pickDay(page: Page, isoDate: string) {
    const day = page.locator(`[data-date="${isoDate}"]`);
    if (!(await day.count())) await page.getByRole("button", { name: "Mois suivant" }).click();
    await day.click();
    await page.locator(`input[name="slotId"][value="${SLOT_ID}"]`).check();
  }

  async function fillDelivery(page: Page, date: string) {
    await page.locator('select[name="deliveryZone"]').selectOption(zone.name);
    await page.locator('[name="address"]').fill("12 rue des Jasmins");
    await pickDay(page, date);
  }

  async function fillContact(page: Page, phone: string) {
    await page.locator('input[name="name"]').fill("Mohamed Ben Ahmed");
    await page.locator('input[name="email"]').fill("client@example.com");
    await page.locator('input[name="phone"]').fill(phone);
  }

  async function send(page: Page) {
    await page.locator('input[name="terms"]').check();
    await page.getByRole("button", { name: "Envoyer la commande" }).click();
  }

  const sent = (page: Page) =>
    expect(page).toHaveURL(new RegExp(`/order-confirmation/${ORDER_NUMBER}#token=`));

  for (const width of [320, 375, 430]) {
    test(`the cart keeps names and unit prices whole at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await addToCart(page);
      await page.goto("/panier");

      const name = page.getByRole("main").getByRole("heading", { name: BOUQUETS[0].name });
      expect(await name.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      const amount = page.getByText("Prix unitaire").locator("span");
      await expect(amount).toHaveText(/\d+,\d{3}\sTND/);
      expect(await amount.evaluate((el) => el.getClientRects().length)).toBe(1);
      // Aucun montant de la page ne se coupe entre le chiffre et « TND »
      const amounts = page.getByRole("main").getByText(/^\d+,\d{3}\sTND$/);
      for (const rects of await amounts.evaluateAll((all) => all.map((el) => el.getClientRects().length))) expect(rects).toBe(1);
      for (const box of await amounts.evaluateAll((all) => all.map((el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)))) {
        expect(box).toBeLessThan(1.5);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
      await expect(page.getByRole("button", { name: `Retirer ${BOUQUETS[0].name}` })).toBeInViewport();
    });
  }

  for (const width of [320, 375, 390, 430, 768]) {
    test(`the confirmation keeps every amount on one line at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`/order-confirmation/${ORDER_NUMBER}?token=${ORDER_TOKEN}`);
      const amounts = page.getByRole("main").getByText(/^\d+,\d{3}\sTND$/);
      await expect(amounts.first()).toBeVisible();
      // Un montant coupé occupe deux hauteurs de ligne
      const lines = await amounts.evaluateAll((all) =>
        all.map((el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)),
      );
      expect(lines.length).toBeGreaterThanOrEqual(5);
      for (const height of lines) expect(height).toBeLessThan(1.5);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
    });
  }

  test("from a product card to the confirmation page", async ({ page, api }) => {
    const date = inThreeDays();
    await addToCart(page);
    await page.getByRole("banner").getByRole("link", { name: "Panier" }).click();
    await page.getByRole("button", { name: "Passer la commande" }).click();
    await expect(page).toHaveURL(/\/checkout$/);

    await page.getByRole("radio", { name: /Pour moi/ }).check();
    await next(page);
    await step(page, 2);
    await fillDelivery(page, date);
    await next(page);
    await fillContact(page, "23 345 678");
    await expect(page.locator('input[name="paymentChoice"][value="CASH"]')).toBeChecked();
    await next(page);
    await step(page, 4);

    // Sans les conditions générales, rien ne part
    await page.getByRole("button", { name: "Envoyer la commande" }).click();
    await expect(page.getByText("Acceptez les conditions")).toBeVisible();
    expect(api.createdOrders).toHaveLength(0);
    await send(page);
    await sent(page);

    expect(api.createdOrders).toHaveLength(1);
    expect(api.createdOrders[0]).toMatchObject({
      customerName: "Mohamed Ben Ahmed",
      customerEmail: "client@example.com",
      customerPhone: "23 345 678",
      paymentChoice: "CASH",
      isGift: false,
      deliveryType: "LIVRAISON",
      deliveryAddress: "12 rue des Jasmins",
      deliveryZone: zone.name,
      deliveryDate: date,
      slotId: SLOT_ID,
      clientRequestId: expect.any(String),
      expectedTotal: bouquet.price! + zone.price,
      items: [{ productType: "BOUQUET", bouquetId: bouquet.id, bouquetName: bouquet.name, quantity: 1, unitPrice: bouquet.price }],
    });

    // The cart is emptied once the order is placed.
    await expect(page.getByRole("banner").getByRole("link", { name: "Panier" })).toContainText("0");
  });

  test("a gift ordered from abroad, paid by money transfer", async ({ page, api }) => {
    await addToCart(page);
    await page.goto("/checkout");
    await page.getByRole("radio", { name: /Pour offrir/ }).check();
    await next(page);
    await expect(page.getByText("Indiquez le nom de la personne")).toBeVisible();
    await expect(page.locator('input[name="recipientName"]')).toBeFocused();
    await page.locator('input[name="recipientName"]').fill("Ines Trabelsi");
    await page.locator('textarea[name="cardMessage"]').fill("Joyeux anniversaire");
    await next(page);

    await fillDelivery(page, inThreeDays());
    await page.locator('input[name="recipientPhone"]').fill("20 111 222");
    await next(page);

    await fillContact(page, "+33 6 12 34 56 78");
    await expect(page.locator('input[name="paymentChoice"][value="MONEY_TRANSFER"]')).toBeChecked();
    await expect(page.locator('input[name="paymentChoice"][value="CASH"]')).toHaveCount(0);
    await next(page);
    await send(page);
    await sent(page);

    expect(api.createdOrders[0]).toMatchObject({
      isGift: true,
      recipientName: "Ines Trabelsi",
      recipientPhone: "20 111 222",
      cardMessage: "Joyeux anniversaire",
      customerPhone: "+33 6 12 34 56 78",
      paymentChoice: "MONEY_TRANSFER",
    });

    // La page de suivi demande le mandat
    await expect(page.getByRole("heading", { level: 1, name: "Commande enregistrée" })).toBeVisible();
    await expect(page.getByText("Boura Test")).toBeVisible();
    await page.getByRole("button", { name: "Envoyer la référence" }).click();
    await expect(page.getByText("Référence : 6 à 40 lettres ou chiffres")).toBeVisible();
    await page.locator('input[name="reference"]').fill("1234567890");
    await page.locator('input[name="senderName"]').fill("Marie Durand");
    await page.getByRole("button", { name: "Envoyer la référence" }).click();
    await expect(page.getByText("Référence reçue")).toBeVisible();
    await expect(page.getByRole("button", { name: "Corriger la référence" })).toBeVisible();
    expect(api.transfers).toEqual([
      { token: ORDER_TOKEN, service: "WESTERN_UNION", reference: "1234567890", senderName: "Marie Durand" },
    ]);
  });

  test("pickup paid in the shop, and a reload loses nothing", async ({ page, api }) => {
    await addToCart(page);
    await page.goto("/checkout");
    await page.getByRole("radio", { name: /Pour moi/ }).check();
    await next(page);
    await page.getByRole("radio", { name: "Retrait" }).check();
    await pickDay(page, inThreeDays());
    await next(page);
    await fillContact(page, "23 345 678");
    await page.locator('input[name="paymentChoice"][value="SHOP"]').check();

    await page.reload();
    await step(page, 3);
    await expect(page.getByText("Nous avons repris votre commande")).toBeVisible();
    await expect(page.locator('input[name="name"]')).toHaveValue("Mohamed Ben Ahmed");
    await expect(page.locator('input[name="paymentChoice"][value="SHOP"]')).toBeChecked();
    await next(page);
    await send(page);
    await sent(page);

    expect(api.createdOrders).toHaveLength(1);
    expect(api.createdOrders[0]).toMatchObject({ deliveryType: "MAGASIN", shop: "MIDOUN", paymentChoice: "SHOP" });
    expect(api.createdOrders[0]).not.toHaveProperty("deliveryZone");
  });

  test("a slot that filled up brings back to step 2 and keeps the rest", async ({ page, api }) => {
    await addToCart(page);
    await page.goto("/checkout");
    await page.getByRole("radio", { name: /Pour moi/ }).check();
    await next(page);
    await fillDelivery(page, inThreeDays());
    await next(page);
    await fillContact(page, "23 345 678");
    await next(page);
    api.refuseNextOrder = "SLOT_FULL";
    await send(page);

    await step(page, 2);
    await expect(page.getByRole("alert").first()).toContainText("vient de se remplir");
    await expect(page.locator('[name="address"]')).toHaveValue("12 rue des Jasmins");
    await page.locator(`input[name="slotId"][value="${SLOT_ID}"]`).check();
    await next(page);
    await next(page);
    await send(page);
    await sent(page);

    // Le même identifiant d'envoi : le refus n'avait rien enregistré
    expect(api.createdOrders).toHaveLength(2);
    expect(api.createdOrders[1].clientRequestId).toBe(api.createdOrders[0].clientRequestId);
  });

  test("a delivery for oneself needs a Tunisian number", async ({ page, api }) => {
    await addToCart(page);
    await page.goto("/checkout");
    await page.getByRole("radio", { name: /Pour moi/ }).check();
    await next(page);
    await fillDelivery(page, inThreeDays());
    await next(page);
    await fillContact(page, "+33 6 12 34 56 78");
    await next(page);
    await expect(page.getByText("un numéro tunisien est nécessaire")).toBeVisible();
    await step(page, 3);
    expect(api.createdOrders).toHaveLength(0);
  });

  const fail = (page: Page, path: string) =>
    page.route(`${MOCK_API_URL}${path}`, (route) => route.fulfill({ status: 500, json: { statusCode: 500, message: ["Panne"] } }));

  async function toStepTwo(page: Page) {
    await addToCart(page);
    await page.goto("/checkout");
    await page.getByRole("radio", { name: /Pour moi/ }).check();
    await next(page);
  }

  test("a shop that is switched off is not offered for pickup", async ({ page, api }) => {
    Object.assign(api.shopInfo, { houmtSoukActive: "false", houmtSoukAddress: "Houmt Souk, centre" });
    await toStepTwo(page);
    await page.getByRole("radio", { name: "Retrait" }).check();
    await expect(page.getByRole("radio", { name: /Boura Midoun/ })).toBeVisible();
    await expect(page.getByRole("radio", { name: /Houmt Souk/ })).toHaveCount(0);
  });

  test("without the delivery fees, nothing moves on and no false total is shown", async ({ page }) => {
    await toStepTwo(page);
    await fillDelivery(page, inThreeDays());
    await page.evaluate(() => {
      const saved = JSON.parse(sessionStorage.getItem("boura.checkout")!);
      sessionStorage.setItem("boura.checkout", JSON.stringify(saved));
    });
    await fail(page, "/delivery-zones*");
    await page.reload();
    // Aucun « Total » sans les frais : le récapitulatif le dit
    await expect(page.getByRole("complementary")).toContainText("Tarif indisponible");
    await expect(page.getByRole("complementary")).toContainText("Hors livraison");
    await next(page);
    await step(page, 2);
    await expect(page.getByText("Les frais de livraison ne se chargent pas")).toBeVisible();
  });

  test("without the payment options, a chosen transfer never turns into cash", async ({ page, api }) => {
    await toStepTwo(page);
    await fillDelivery(page, inThreeDays());
    await next(page);
    await fillContact(page, "23 345 678");
    await page.locator('input[name="paymentChoice"][value="BANK_TRANSFER"]').check();
    await next(page);
    await step(page, 4);
    await fail(page, "/payment-options*");
    await page.reload();
    await page.locator('input[name="terms"]').check();
    await page.getByRole("button", { name: "Envoyer la commande" }).click();

    await step(page, 3);
    await expect(page.getByText("Les moyens de paiement ne se chargent pas").first()).toBeVisible();
    await expect(page.locator('input[name="paymentChoice"]')).toHaveCount(0);
    expect(api.createdOrders).toHaveLength(0);
  });

  test("a slot that filled up does not pass step 2", async ({ page }) => {
    await toStepTwo(page);
    await fillDelivery(page, inThreeDays());
    await page.route(`${MOCK_API_URL}/slots?*`, (route) => {
      const date = new URL(route.request().url()).searchParams.get("from")!;
      return route.fulfill({ json: [{ date, slotId: SLOT_ID, startTime: "09:00", endTime: "12:00", available: false }] });
    });
    await page.reload();
    await expect(page.locator(`input[name="slotId"][value="${SLOT_ID}"]`)).toBeDisabled();
    await next(page);
    await step(page, 2);
    await expect(page.getByText("Choisissez un créneau disponible")).toBeVisible();
  });

  test("a delivered gift is only offered slots that can still be paid", async ({ page }) => {
    await addToCart(page);
    await page.goto("/checkout");
    await page.getByRole("radio", { name: /Pour offrir/ }).check();
    await page.locator('input[name="recipientName"]').fill("Ines");
    const asked = page.waitForRequest((request) => request.url().includes("/slots?"));
    await next(page);
    expect(new URL((await asked).url()).searchParams.get("prepaid")).toBe("true");
  });

  test("tracking never shows one shop’s address for the other", async ({ page }) => {
    await page.route(`${MOCK_API_URL}/orders/number/${ORDER_NUMBER}`, async (route) =>
      route.fulfill({ json: { ...SAMPLE_ORDER, deliveryType: "MAGASIN", shop: "HOUMT_SOUK" } }));
    await fail(page, "/shop-info");
    await page.goto(`/order-confirmation/${ORDER_NUMBER}#token=${ORDER_TOKEN}`);
    await expect(page.getByText("Boura Houmt Souk. Appelez la boutique")).toBeVisible();
    await expect(page.getByText("Confirmation de la boutique")).toBeVisible();
  });

  test("order tracking shows only status and date for a number and e-mail", async ({ page }) => {
    await page.goto("/order-verify");

    await page.getByRole("main").locator('input[type="text"]').first().fill(ORDER_NUMBER);
    await page.getByRole("main").locator('input[type="email"]').fill("client@example.com");
    await page.getByRole("main").locator('button[type="submit"]').click();

    const result = page.getByRole("status").filter({ hasText: ORDER_NUMBER });
    await expect(result).toContainText("Confirmation en attente");
    await expect(result).toContainText("lien reçu par e-mail");
    await expect(page).toHaveURL(/\/order-verify$/);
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

  const recap = (page: Page) => page.getByRole("main").locator("dl");

  async function addTwo(page: Page) {
    await addToCart(page);
    const card = page.getByRole("link", { name: BOUQUETS[1].name });
    await card.hover();
    await card.getByRole("button").first().click();
    await expect(page.getByRole("banner").getByRole("link", { name: "Panier" })).toContainText("2");
    await page.goto("/panier");
  }

  test("the cart promises no total before the zone, then the one checkout asks", async ({ page }) => {
    await addToCart(page);
    await page.goto("/panier");
    await expect(recap(page)).toContainText("Calculée selon la zone");
    await expect(recap(page)).toContainText("Hors livraison");
    await expect(page.getByRole("main")).not.toContainText("Gratuite");

    await page.goto("/checkout");
    await page.getByRole("radio", { name: /Pour moi/ }).check();
    await next(page);
    await page.locator('select[name="deliveryZone"]').selectOption(zone.name);
    await page.goto("/panier");
    await expect(recap(page)).toContainText(`Livraison à ${zone.name}`);
    await expect(recap(page)).toContainText(`Total`);
    await expect(recap(page)).toContainText(`${bouquet.price! + zone.price},000`);
  });

  test("pickup and a free zone say so, a failing API says the fee is unknown", async ({ page }) => {
    await page.route(`${MOCK_API_URL}/delivery-zones*`, (route) => route.fulfill({ json: [{ ...zone, price: 0 }] }));
    await toStepTwo(page);
    await page.locator('select[name="deliveryZone"]').selectOption(zone.name);
    await page.goto("/panier");
    await expect(recap(page)).toContainText("Gratuite");
    await expect(recap(page)).toContainText("Livraison gratuite");

    await page.goto("/checkout");
    await page.getByRole("radio", { name: "Retrait" }).check();
    await page.goto("/panier");
    await expect(recap(page)).toContainText("Sans frais");

    await page.evaluate(() => sessionStorage.removeItem("boura.checkout"));
    await fail(page, "/delivery-zones*");
    await page.reload();
    await expect(recap(page)).toContainText("Tarif indisponible");
    await expect(recap(page)).toContainText("Hors livraison");
  });

  test("a removed line comes back with its quantity, and focus follows", async ({ page }) => {
    await addTwo(page);
    const second = page.getByRole("group", { name: BOUQUETS[1].name });
    await second.getByRole("button", { name: "Augmenter la quantité" }).click();
    await second.getByRole("button", { name: `Retirer ${BOUQUETS[1].name} du panier` }).click();

    const undo = page.getByRole("button", { name: `Annuler la suppression de ${BOUQUETS[1].name}` });
    await expect(undo).toBeFocused();
    await expect(page.getByRole("status").filter({ hasText: `${BOUQUETS[1].name} retiré du panier` })).toHaveCount(1);
    await expect(page.getByRole("group", { name: bouquet.name })).toBeVisible();

    await undo.press("Enter");
    await expect(second).toBeFocused();
    await expect(second).toContainText("130,000");

    // La première ligne retirée : le focus passe à la suivante
    await page.getByRole("button", { name: `Retirer ${bouquet.name} du panier` }).click();
    await expect(second).toBeFocused();
  });

  test("the last line can be restored, unless the shop no longer sells it", async ({ page }) => {
    await addToCart(page);
    await page.goto("/panier");
    const remove = page.getByRole("button", { name: `Retirer ${bouquet.name} du panier` });
    const undo = page.getByRole("button", { name: `Annuler la suppression de ${bouquet.name}` });

    await remove.click();
    await expect(page.getByRole("heading", { name: "Votre panier est vide" })).toBeVisible();
    await expect(undo).toBeFocused();
    await undo.click();
    await expect(page.getByRole("group", { name: bouquet.name })).toBeFocused();

    await page.route(`${MOCK_API_URL}/bouquets/slug/*`, (route) =>
      route.fulfill({ json: { ...bouquet, status: "out_of_stock" } }));
    await remove.click();
    await undo.click();
    await expect(page.getByRole("main")).toContainText(`${bouquet.name} n’est plus disponible à la commande`);
    await expect(page.getByRole("link", { name: "Voir la fiche" })).toBeFocused();
    await expect(page.getByRole("heading", { name: "Votre panier est vide" })).toBeVisible();
  });

  test("the clear-cart question reopens after Escape on a restored cart", async ({ page }) => {
    await addToCart(page);
    await page.goto("/panier");
    await page.getByRole("button", { name: `Retirer ${bouquet.name} du panier` }).click();
    await page.getByRole("button", { name: `Annuler la suppression de ${bouquet.name}` }).click();

    const clear = page.getByRole("button", { name: "Vider le panier" });
    const question = page.getByRole("dialog", { name: "Vider le panier" });
    await clear.click();
    await page.keyboard.press("Escape");
    await expect(question).toBeHidden();
    await clear.click();
    await expect(question).toBeVisible();
  });

  test("a chosen zone is not asked again while the fees load, and retry stays put", async ({ page }) => {
    await addToCart(page);
    await page.goto("/checkout");
    await page.getByRole("radio", { name: /Pour moi/ }).check();
    await next(page);
    await page.locator('select[name="deliveryZone"]').selectOption(zone.name);

    let release = () => {};
    const held = new Promise<void>((resolve) => { release = resolve; });
    await page.route(`${MOCK_API_URL}/delivery-zones*`, async (route) => {
      await held;
      await route.fulfill({ status: 500, json: { statusCode: 500, message: ["Panne"] } });
    });
    await page.goto("/panier");
    await expect(page.getByText(`Chargement du tarif pour ${zone.name}`)).toBeVisible();
    await expect(page.getByRole("main")).not.toContainText("dès que vous choisissez");
    release();
    const retry = page.getByRole("button", { name: /Réessayer|Nouvel essai/ });
    await expect(retry).toHaveText("Réessayer");

    await page.route(`${MOCK_API_URL}/delivery-zones*`, () => {});
    await retry.click();
    await expect(retry).toHaveText("Nouvel essai…");
    await expect(recap(page)).toContainText("Tarif indisponible");
  });

  test("a line whose price was erased does not come back at zero", async ({ page }) => {
    await addToCart(page);
    await page.goto("/panier");
    await page.route(`${MOCK_API_URL}/bouquets/slug/*`, (route) =>
      route.fulfill({ json: { ...bouquet, price: 0, effectivePrice: 0 } }));
    await page.getByRole("button", { name: `Retirer ${bouquet.name} du panier` }).click();
    await page.getByRole("button", { name: `Annuler la suppression de ${bouquet.name}` }).click();
    await expect(page.getByRole("main")).toContainText("n’est plus disponible à la commande");
    await expect(page.getByRole("heading", { name: "Votre panier est vide" })).toBeVisible();
  });

  async function toReview(page: Page, payment = "CASH") {
    await toStepTwo(page);
    await fillDelivery(page, inThreeDays());
    await next(page);
    await fillContact(page, "23 345 678");
    await page.locator(`input[name="paymentChoice"][value="${payment}"]`).check();
    await next(page);
    await step(page, 4);
    await page.locator('input[name="terms"]').check();
  }

  const envoyer = (page: Page) => page.getByRole("button", { name: "Envoyer la commande" });

  test("a changed place says why the slot is asked again and keeps the gift", async ({ page }) => {
    await addToCart(page);
    await page.goto("/checkout");
    await page.getByRole("radio", { name: /Pour offrir/ }).check();
    await page.locator('[name="recipientName"]').fill("Leïla");
    await page.locator('[name="cardMessage"]').fill("Joyeux anniversaire");
    await next(page);
    await fillDelivery(page, inThreeDays());
    await page.locator('[name="recipientPhone"]').fill("23 345 678");

    const main = page.getByRole("main");
    await page.getByRole("radio", { name: "Retrait" }).check();
    await expect(main).toContainText("Choisissez à nouveau un créneau");
    await expect(main).toContainText(`valait pour la livraison à ${zone.name}`);
    await expect(main).toContainText("Nous gardons le nom de Leïla, son numéro, l’adresse et le mot de la carte.");
    await expect(main).toContainText(`Retrait sans frais. Nouveau total : ${bouquet.price},000`);

    await page.getByRole("radio", { name: "Livraison" }).check();
    await expect(main).toContainText(`Nouveau total : ${bouquet.price! + zone.price},000`);
    await expect(page.locator('[name="address"]')).toHaveValue("12 rue des Jasmins");
    await expect(page.locator('[name="recipientPhone"]')).toHaveValue("23 345 678");
    await page.locator(`input[name="slotId"][value="${SLOT_ID}"]`).check();
    await expect(main).not.toContainText("Choisissez à nouveau un créneau");
  });

  test("a prepaid order shows what is due and that sending is not paying", async ({ page }) => {
    await toReview(page, "BANK_TRANSFER");
    const main = page.getByRole("main");
    await expect(main).toContainText("À payer avant la remise");
    await expect(main).toContainText("Reste ensuite");
    await expect(main).toContainText("Envoyer la commande ne vaut pas paiement");
    await expect(main).not.toContainText("Acompte");
  });

  test("a new price asks for a new approval", async ({ page, api }) => {
    await toReview(page);
    await page.route(`${MOCK_API_URL}/bouquets/slug/*`, (route) =>
      route.fulfill({ json: { ...bouquet, price: bouquet.price! + 3, effectivePrice: bouquet.price! + 3 } }));
    api.refuseNextOrder = "PRICE_CHANGED";
    await envoyer(page).click();

    const card = page.getByRole("alert").filter({ hasText: "Le prix a changé" });
    await expect(card).toBeFocused();
    await expect(card).toContainText(`${bouquet.price! + zone.price},000`);
    await expect(card).toContainText(`${bouquet.price! + zone.price + 3},000`);
    await expect(envoyer(page)).toHaveCount(0);
    await page.getByRole("button", { name: "Accepter et envoyer" }).click();
    await sent(page);
    expect(api.createdOrders.at(-1)).toMatchObject({ expectedTotal: bouquet.price! + zone.price + 3 });
  });

  test("a lost answer is looked up before anything is sent again", async ({ page, api }) => {
    await toReview(page);
    let posts = 0;
    await page.route(`${MOCK_API_URL}/orders`, (route) => { posts++; return route.abort(); });
    await envoyer(page).click();
    await expect(page.getByRole("heading", { name: "Nous n’avons pas reçu la réponse" })).toBeFocused();

    api.lookup = SAMPLE_ORDER;
    await page.getByRole("button", { name: "Vérifier ma commande" }).click();
    await expect(page.getByRole("heading", { name: "Votre commande est bien enregistrée" })).toBeVisible();
    await expect(page.getByRole("main")).toContainText(ORDER_NUMBER);
    await page.getByRole("button", { name: "Voir le suivi et le paiement" }).click();
    await sent(page);
    expect(posts).toBe(1);
  });

  test("with nothing recorded, the same order can be sent once more", async ({ page, api }) => {
    await toReview(page);
    const ids: string[] = [];
    await page.route(`${MOCK_API_URL}/orders`, (route) => {
      ids.push(route.request().postDataJSON().clientRequestId);
      return ids.length === 1 ? route.fulfill({ status: 503, json: { message: ["Panne"] } }) : route.fallback();
    });
    await envoyer(page).click();
    await page.getByRole("button", { name: "Vérifier ma commande" }).click();
    await expect(page.getByRole("heading", { name: "Aucune commande enregistrée" })).toBeVisible();
    await envoyer(page).click();
    await sent(page);
    expect(api.createdOrders).toHaveLength(1);
    expect(ids[1]).toBe(ids[0]);
  });

  test("the checkout fits a 320px phone, with the total next to the button", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await toReview(page, "BANK_TRANSFER");
    await expect(envoyer(page)).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });

  test("a shop closed to orders is not a lost answer", async ({ page }) => {
    await toReview(page);
    await page.route(`${MOCK_API_URL}/orders`, (route) => route.fulfill({
      status: 503, json: { statusCode: 503, code: "ORDERING_DISABLED", message: ["La commande en ligne n'est pas encore ouverte."] },
    }));
    await envoyer(page).click();
    await expect(page.getByRole("main")).toContainText("La commande en ligne n'est pas encore ouverte.");
    await expect(page.getByRole("heading", { name: "Nous n’avons pas reçu la réponse" })).toHaveCount(0);
  });

  test("the price comparison leaves with the place it was made for", async ({ page, api }) => {
    await toReview(page);
    api.refuseNextOrder = "PRICE_CHANGED";
    await envoyer(page).click();
    await expect(page.getByRole("heading", { name: "Le prix a changé" })).toBeVisible();
    await page.getByRole("button", { name: "Modifier : Quand et où" }).click();
    await page.getByRole("radio", { name: "Retrait" }).check();
    await page.locator(`input[name="slotId"][value="${SLOT_ID}"]`).check();
    await next(page);
    await next(page);
    await step(page, 4);
    await expect(page.getByRole("heading", { name: "Le prix a changé" })).toHaveCount(0);
    await expect(envoyer(page)).toBeVisible();
  });

  test("with fees that cannot be reloaded, no new total is claimed", async ({ page, api }) => {
    await toReview(page);
    await fail(page, "/delivery-zones*");
    api.refuseNextOrder = "PRICE_CHANGED";
    await envoyer(page).click();
    await expect(page.getByRole("main")).toContainText("Impossible d’actualiser les prix");
    await expect(page.getByRole("main")).not.toContainText("Nouveau total");
  });

  test("a check that fails says why, offers a way out, and asks for what was sent", async ({ page }) => {
    await toReview(page);
    await page.route(`${MOCK_API_URL}/orders`, (route) => route.abort());
    const asked: unknown[] = [];
    await page.route(`${MOCK_API_URL}/orders/lookup`, (route) => {
      asked.push(route.request().postDataJSON().email);
      return route.fulfill({ status: 429, json: { statusCode: 429, message: ["Trop"] } });
    });
    await envoyer(page).click();
    await page.getByRole("button", { name: "Vérifier ma commande" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Trop d’essais" })).toBeVisible();
    await expect(page.getByRole("link", { name: "appeler la boutique" })).toHaveAttribute("href", /^tel:/);
    expect(asked).toEqual(["client@example.com"]);
    await page.getByRole("button", { name: "Relire ma commande" }).click();
    await step(page, 4);
  });

  test("an email corrected while waiting does not hide the order sent", async ({ page }) => {
    await toReview(page);
    let drop = () => {};
    const held = new Promise<void>((resolve) => { drop = resolve; });
    await page.route(`${MOCK_API_URL}/orders`, async (route) => { await held; await route.abort(); });
    await envoyer(page).click();
    await page.getByRole("button", { name: "Modifier : Coordonnées et paiement" }).click();
    await page.locator('input[name="email"]').fill("autre@example.com");
    drop();
    const request = page.waitForRequest(`${MOCK_API_URL}/orders/lookup`);
    await page.getByRole("button", { name: "Vérifier ma commande" }).click();
    expect((await request).postDataJSON()).toMatchObject({ email: "client@example.com" });
  });

  test("sent offline, the order is not left waiting nor sent later on its own", async ({ page, context }) => {
    await toReview(page);
    // Le simulacre répond même hors ligne : la requête est coupée avec le réseau
    let posts = 0;
    await page.route(`${MOCK_API_URL}/orders`, (route) => { posts++; return route.abort(); });
    await context.setOffline(true);
    await envoyer(page).click();
    await expect(page.getByRole("heading", { name: "Nous n’avons pas reçu la réponse" })).toBeVisible();

    await context.setOffline(false);
    await page.getByRole("button", { name: "Vérifier ma commande" }).click();
    await expect(page.getByRole("heading", { name: "Aucune commande enregistrée" })).toBeVisible();
    expect(posts).toBe(1);
  });
});
