import { ORDERING_OPEN } from "./support/env";
import { expect, test } from "./support/test";
import type { Page } from "@playwright/test";

// Le serveur rend la page à l'heure réelle, le navigateur la recalcule à l'heure fixée
// ici : chaque test vérifie donc aussi ce passage, sans erreur d'hydratation.
const at = (page: Page, local: string) => page.clock.install({ time: new Date(`${local}+01:00`) });

const bar = (page: Page) => page.getByRole("complementary", { name: "Ouverture de Boura Houmt Souk" });

test("avant l'ouverture, l'accueil compte les jours", async ({ page }) => {
  await at(page, "2027-01-05T12:00:00");
  await page.goto("/");

  await expect(bar(page)).toContainText("J-5");
  await expect(bar(page)).toContainText("Boura Houmt Souk ouvre le dimanche 10 janvier à la Marina");
  await expect(bar(page).getByText("Dans 5 jours.")).toBeAttached();
  await expect(bar(page).getByRole("link", { name: "Découvrir la boutique" })).toHaveAttribute("href", "/houmt-souk");
});

test("le jour J, la barre passe seule à « Nouvelle boutique » à la fermeture", async ({ page }) => {
  await at(page, "2027-01-10T16:59:00");
  await page.goto("/");

  await expect(bar(page)).toContainText("C’est aujourd’hui !");
  await expect(bar(page)).toContainText("Nous vous attendons jusqu’à 17 h");

  await page.clock.fastForward("02:00");
  await expect(bar(page)).toContainText("Nouvelle boutique à la Marina Houmt Souk");
});

test("trois semaines plus tard, plus de barre", async ({ page }) => {
  await at(page, "2027-02-01T09:00:00");
  await page.goto("/");

  await expect(page.getByRole("contentinfo")).toBeVisible();
  await expect(bar(page)).toHaveCount(0);
});

test("une autre page l'annonce sur une ligne, le suivi de commande pas du tout", async ({ page }) => {
  await at(page, "2027-01-05T12:00:00");
  await page.goto("/bouquets");

  await expect(bar(page)).toContainText("J-5");
  expect((await bar(page).boundingBox())!.height).toBeLessThanOrEqual(64);

  if (!ORDERING_OPEN) return;
  await page.getByRole("link", { name: "Suivre ma commande" }).first().click();
  await expect(page).toHaveURL(/order-verify/);
  await expect(bar(page)).toHaveCount(0);
});

for (const width of [360, 390, 768, 1440]) {
  test(`aucun débordement à ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await at(page, "2027-01-10T10:00:00");
    await page.goto("/");

    await expect(bar(page)).toContainText("C’est aujourd’hui !");
    // La barre seule : à 360 px, les boutons de commande de l’en-tête dépassent déjà sans elle
    const outside = await bar(page).evaluate((aside) =>
      [...aside.querySelectorAll("p, a")].filter((el) => {
        const { left, right } = el.getBoundingClientRect();
        return left < 0 || right > document.documentElement.clientWidth;
      }).length,
    );
    expect(outside).toBe(0);
  });
}

const carousel = (page: Page) => page.getByRole("region", { name: "Annonces de l’ouverture" });

test("sans offre confirmée, l’accueil n’a qu’une carte, sans flèches ni points", async ({ page, request }) => {
  await at(page, "2027-01-05T12:00:00");
  await page.goto("/");

  await expect(carousel(page)).toContainText("Dimanche 10 janvier, de 11 h à 17 h", { ignoreCase: true });
  await expect(carousel(page).getByRole("link", { name: "Itinéraire" })).toHaveAttribute("href", /maps\.app\.goo\.gl/);
  await expect(carousel(page).getByRole("button")).toHaveCount(0);
  expect(await (await request.get("/")).text()).not.toContain("Une rose offerte");
});

test("le carrousel disparaît à la fermeture du jour J", async ({ page }) => {
  await at(page, "2027-01-10T16:59:00");
  await page.goto("/");

  await expect(carousel(page)).toBeVisible();
  await page.clock.fastForward("02:00");
  await expect(carousel(page)).toHaveCount(0);
});

test("la page de la boutique donne tout pour venir", async ({ page }) => {
  const google: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("google.com/maps")) google.push(request.url());
  });
  await at(page, "2027-01-05T12:00:00");
  await page.goto("/houmt-souk");

  await expect(page.getByRole("heading", { level: 1, name: "Boura Houmt Souk" })).toBeVisible();
  await expect(page.getByText("Ouverture le dimanche 10 janvier 2027")).toBeVisible();
  await expect(page.getByRole("link", { name: "Itinéraire" })).toHaveAttribute("href", /maps\.app\.goo\.gl/);
  await expect(page.getByRole("main").getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", /wa\.me\/21627273760/);
  await expect(page.getByText("Marina Houmt Souk", { exact: true })).toBeVisible();
  await expect(page.getByText("Une rose offerte")).toHaveCount(0);
  await expect(bar(page)).toHaveCount(0);
  if (!ORDERING_OPEN) await expect(page.getByRole("main").getByText(/commander|acheter|panier/i)).toHaveCount(0);

  expect(google).toEqual([]);
  await page.route("https://www.google.com/maps**", (route) => route.fulfill({ body: "carte" }));
  await page.getByRole("button", { name: "Afficher la carte" }).click();
  await expect(page.locator("iframe[title='Boura Houmt Souk sur Google Maps']")).toBeVisible();
});

test("après l'ouverture, la page garde l'adresse mais plus l'événement", async ({ page }) => {
  await at(page, "2027-01-12T12:00:00");
  await page.goto("/houmt-souk");

  await expect(page.getByRole("heading", { level: 2, name: "Nous trouver" })).toBeVisible();
  await expect(page.getByText("Ouverture le")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Ajouter à mon agenda" })).toHaveCount(0);
});

test("le fichier d'agenda", async ({ request }) => {
  const ics = await request.get("/houmt-souk/ouverture.ics");
  expect(ics.headers()["content-type"]).toContain("text/calendar");
  expect(await ics.text()).toContain("DTSTART:20270110T100000Z");
});

for (const width of [360, 1440]) {
  test(`la page de la boutique ne déborde pas à ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/houmt-souk");

    const outside = await page.getByRole("main").evaluate((main) =>
      [...main.querySelectorAll("h1, h2, p, a, dl")].filter(
        (el) => el.getBoundingClientRect().right > document.documentElement.clientWidth,
      ).length,
    );
    expect(outside).toBe(0);
  });
}

test("la fiche bouquet reprend le rendu du serveur sans erreur", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/bouquets/tendresse");

  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Boura Houmt Souk" })).toBeVisible();
  expect(errors).toEqual([]);
});

// La boutique sert déjà avant l'ouverture officielle : le retrait y est proposé sans date
test("la page Livraison propose le retrait à Houmt Souk avant l'ouverture officielle", async ({ page }) => {
  test.skip(ORDERING_OPEN, "Le retrait en boutique n'est décrit qu'en vitrine");
  await page.goto("/livraison");

  await expect(page.getByRole("main").getByText("Boura Houmt Souk", { exact: true })).toBeVisible();
});
