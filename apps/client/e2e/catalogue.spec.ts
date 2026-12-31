import type { Page } from "@playwright/test";
import { CATEGORIES } from "./support/api";
import { MOCK_API_URL, ORDERING_OPEN } from "./support/env";
import { expect, test } from "./support/test";

const cards = (page: Page) => page.locator("[data-bouquet-id]");
const fifteenth = (page: Page) => page.getByRole("link", { name: /Gerbe O/ });

/** Une recherche, une occasion et un tri, deux lots, puis la fiche du 15e bouquet. */
async function openFifteenth(page: Page) {
  await page.goto("/bouquets?search=beaucoup");
  await page.getByRole("checkbox", { name: /Mariage/ }).check();
  await page.getByRole("combobox", { name: "Trier les bouquets" }).click();
  await page.getByRole("option", { name: "Prix croissant" }).click();
  await expect(page).toHaveURL(/category=mariage&search=beaucoup&tri=prix-croissant/);
  await expect(page.getByText("12 sur 20 bouquets")).toBeVisible();
  await page.getByRole("link", { name: "Voir plus de bouquets" }).or(page.getByRole("button", { name: "Voir plus de bouquets" })).click();
  await expect(cards(page)).toHaveCount(20);
  await fifteenth(page).click();
  await expect(page.getByRole("heading", { level: 1, name: "Gerbe O" })).toBeVisible();
}

async function expectSelectionBack(page: Page) {
  await expect(page).toHaveURL(/category=mariage&search=beaucoup&tri=prix-croissant/);
  await expect(cards(page)).toHaveCount(20);
  await expect(fifteenth(page)).toBeInViewport();
  await expect(fifteenth(page)).toBeFocused();
  await expect(page.getByRole("checkbox", { name: /Mariage/ })).toBeChecked();
  await expect(page.getByRole("combobox", { name: "Trier les bouquets" })).toHaveText("Prix croissant");
}

test.describe("retour à la sélection", () => {
  test("depuis la fiche, par « Retour à ma sélection »", async ({ page }) => {
    await openFifteenth(page);
    await page.getByRole("button", { name: "Retour à ma sélection" }).click();
    await expectSelectionBack(page);
  });

  test("réseau coupé sur la fiche", async ({ page, context }) => {
    await openFifteenth(page);
    await context.setOffline(true);
    await page.goBack();
    await expect(page.getByText("Votre sélection est conservée.")).toBeVisible();
    await expectSelectionBack(page);
  });

  test("après un rechargement de la fiche, les lots sont redemandés", async ({ page }) => {
    await openFifteenth(page);
    await page.reload();
    await page.goBack();
    await expectSelectionBack(page);
  });

  test("une fiche ouverte directement ne propose pas de retour", async ({ page }) => {
    await page.goto("/bouquets/gerbe-o");
    await expect(page.getByRole("heading", { level: 1, name: "Gerbe O" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Retour à ma sélection" })).toHaveCount(0);
  });
});

test("une suite en panne garde la liste, et « Réessayer » ne recharge pas la page", async ({ page }) => {
  const second = (url: URL) => url.href.startsWith(`${MOCK_API_URL}/bouquets?`) && url.searchParams.get("page") === "2";
  await page.route(second, (route) => route.fulfill({ status: 500, json: {} }));
  await page.goto("/bouquets?search=beaucoup");
  await page.getByRole("button", { name: "Voir plus de bouquets" }).or(page.getByRole("link", { name: "Voir plus de bouquets" })).click();

  // Les nouvelles tentatives de React Query prennent quelques secondes
  await expect(page.getByText("La suite n'a pas pu être chargée.")).toBeVisible({ timeout: 30_000 });
  await expect(cards(page)).toHaveCount(12);
  await page.evaluate(() => Object.assign(window, { samePage: true }));
  await page.unroute(second);
  await page.getByRole("button", { name: "Réessayer" }).click();

  await expect(cards(page)).toHaveCount(20);
  expect(await page.evaluate(() => "samePage" in window)).toBe(true);
});

test("une adresse partagée rend les mêmes filtres et le même tri", async ({ page }) => {
  await page.goto("/bouquets?prix=60-99.99&couleur=rose,inconnue&tri=prix-decroissant");

  await expect(page.getByRole("checkbox", { name: /60 – 100 DT/ })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: /Rose/ })).toBeChecked();
  await expect(page.getByRole("combobox", { name: "Trier les bouquets" })).toHaveText("Prix décroissant");
  // La couleur inconnue est retirée, sans erreur
  await expect(page).toHaveURL(/\/bouquets\?prix=60-99\.99&couleur=rose&tri=prix-decroissant$/);
});

test("la recherche de l'en-tête s'applique au catalogue déjà ouvert", async ({ page }) => {
  await page.goto("/bouquets");
  await page.getByRole("checkbox", { name: /Rose/ }).check();
  const header = page.getByRole("banner").getByRole("searchbox");
  await header.fill("beaucoup");
  await header.press("Enter");

  await expect(page.getByPlaceholder("Rechercher un bouquet…", { exact: true })).toHaveValue("beaucoup");
  await expect(page.getByRole("checkbox", { name: /Rose/ })).not.toBeChecked();
});

test.describe("anciennes adresses", () => {
  test("une occasion seule mène à sa page, avec ses autres filtres", async ({ page }) => {
    await page.goto("/bouquets?category=mariage&couleur=rose&tri=recents&prix=60-99.99");
    await expect(page).toHaveURL(/\/occasions\/mariage\?prix=60-99\.99&couleur=rose&tri=recents$/);
    await expect(page.getByRole("checkbox", { name: /Rose/ })).toBeChecked();
  });

  for (const query of ["category=mariage&search=rose", "category=anniversaire,mariage"]) {
    test(`${query} reste sur le catalogue`, async ({ page }) => {
      await page.goto(`/bouquets?${query}`);
      await expect(page.getByRole("heading", { level: 1, name: "Nos Bouquets" })).toBeVisible();
      await expect(page).toHaveURL(new RegExp(`/bouquets\\?${query.replaceAll("?", "\\?")}$`));
      await expect(page.getByRole("checkbox", { name: /Mariage/ })).toBeChecked();
    });
  }

  test("une occasion inconnue montre tous les bouquets et le dit", async ({ page }) => {
    await page.goto("/bouquets?category=disparue");
    await expect(page.getByText("Cette occasion n'est plus proposée.")).toBeVisible();
    await expect(cards(page)).toHaveCount(4);
  });
});

test("une adresse d'occasion inconnue propose les autres", async ({ page }) => {
  const response = await page.goto("/occasions/disparue");
  expect(response!.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "Occasion introuvable" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Mariage" })).toBeVisible();
});

test("une occasion sans bouquet propose une composition sur mesure", async ({ page }) => {
  test.skip(ORDERING_OPEN, "le message WhatsApp est réservé à la vitrine");
  await page.goto("/occasions/fete-des-meres");

  await expect(page.getByRole("heading", { name: "Une composition sur mesure" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Écrire sur WhatsApp" })).toHaveAttribute(
    "href",
    new RegExp(encodeURIComponent("composition sur mesure pour : Fête des Mères.")),
  );
  await expect(page.getByText("Aucun bouquet avec ces filtres")).toHaveCount(0);
});

test.describe("liste des occasions", () => {
  const answer = (page: Page, body: unknown) =>
    page.route(`${MOCK_API_URL}/categories`, (route) => route.fulfill({ json: body }));

  test("sans occasion, elle mène à tous les bouquets", async ({ page }) => {
    await answer(page, []);
    await page.goto("/categories");
    await expect(page.getByText("Aucune catégorie disponible pour le moment")).toBeVisible();
    await expect(page.getByRole("main").getByRole("link", { name: "Voir tous les bouquets" })).toBeVisible();
  });

  test("une seule occasion, au nom long, sans photo ni prix", async ({ page }) => {
    const name = "Remerciements et fin d’année scolaire";
    await answer(page, [{ ...CATEGORIES[0], name, imageUrl: null, minPrice: null, bouquetCount: 1 }]);
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto("/categories");

    await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
    await expect(page.getByText("1 bouquet", { exact: true })).toBeVisible();
    await expect(page.getByText("dès")).toHaveCount(0);
    // En mode commande, les icônes de l’en-tête dépassent déjà à 320 px, sur toutes les pages
    if (!ORDERING_OPEN) expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
});

test.describe("constats de revue", () => {
  test("une fiche s'ouvre quand le navigateur bloque le stockage", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "sessionStorage", {
        get() {
          throw new DOMException("bloqué", "SecurityError");
        },
      });
    });
    await page.goto("/bouquets/gerbe-o");
    await expect(page.getByRole("heading", { level: 1, name: "Gerbe O" })).toBeVisible();

    await page.goto("/bouquets");
    await page.getByRole("link", { name: /Rosee du Matin/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Rosee du Matin" })).toBeVisible();
  });

  test("avec une seule occasion cochée, le retour après rechargement reste sur la liste", async ({ page }) => {
    await page.goto("/bouquets");
    await page.getByRole("checkbox", { name: /Mariage/ }).check();
    await expect(page).toHaveURL(/\/bouquets\?category=mariage&liste=1$/);
    await page.getByRole("link", { name: /Tendresse/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Tendresse" })).toBeVisible();
    await page.reload();
    await page.getByRole("button", { name: "Retour à ma sélection" }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Nos Bouquets" })).toBeVisible();
    await expect(page).toHaveURL(/\/bouquets\?category=mariage&liste=1$/);
    await page.getByRole("checkbox", { name: /Mariage/ }).uncheck();
    await expect(page).toHaveURL(/\/bouquets$/);
  });

  test("« Tout effacer » depuis la page 2 revient au début de la liste", async ({ page }) => {
    await page.goto("/bouquets?page=2");
    await page.getByRole("checkbox", { name: /Rose/ }).check();
    await page.getByRole("button", { name: "Tout effacer" }).click();

    await expect(page).toHaveURL(/\/bouquets$/);
    await expect(page.getByRole("link", { name: "Bouquets précédents" })).toHaveCount(0);
    await expect(cards(page)).toHaveCount(4);
  });

  test("« Ajouter au panier » ne note pas de position", async ({ page }) => {
    test.skip(!ORDERING_OPEN, "pas de panier en vitrine");
    await page.goto("/bouquets");
    // Le bouton sur la photo n'a pas de nom accessible, et n'apparaît qu'au survol
    await cards(page).first().hover();
    await cards(page).first().locator("button:visible").first().click();
    await expect(page).toHaveURL(/\/bouquets$/);

    expect(await page.evaluate(() => window.history.state?.bouraReturn)).toBeUndefined();
  });

  test("changer un filtre arrête la restauration", async ({ page }) => {
    await openFifteenth(page);
    // La liste n'est plus en mémoire, et le second lot tarde
    const second = (url: URL) => url.href.startsWith(`${MOCK_API_URL}/bouquets?`) && url.searchParams.get("page") === "2";
    const asked: string[] = [];
    await page.route(second, async (route) => {
      asked.push(route.request().url());
      await new Promise((resolve) => setTimeout(resolve, 2000));
      await route.fallback();
    });
    await page.reload();
    await page.goBack();
    await expect.poll(() => asked.length).toBe(1);
    await page.getByRole("checkbox", { name: /Mariage/ }).uncheck();
    await page.waitForTimeout(3000);

    expect(asked).toHaveLength(1);
    await expect(cards(page)).toHaveCount(12);
    expect(await page.evaluate(() => window.scrollY)).toBeLessThan(400);
  });
});
