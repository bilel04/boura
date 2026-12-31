import type { Page } from "@playwright/test";
import { BOUQUETS, CATEGORIES, mockApi } from "./support/api";
import { ORDERING_OPEN } from "./support/env";
import { expect, test } from "./support/test";

const PHONE = { width: 390, height: 844 };
const NARROW = { width: 320, height: 640 };

const ribbon = (page: Page) => page.getByRole("navigation", { name: "Navigation principale" });

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("au clavier sur un petit écran, la dernière occasion s'atteint et reste repérée", async ({ page }) => {
  const last = CATEGORIES[CATEGORIES.length - 1];
  await page.setViewportSize(NARROW);
  await page.goto("/cgv");
  const link = ribbon(page).getByRole("link", { name: last.name, exact: true });
  await expect(link).toBeAttached();

  for (let i = 0; i < 30 && !(await link.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press("Tab");
  }
  await expect(link).toBeFocused();
  await page.keyboard.press("Enter");

  const current = ribbon(page).locator('[aria-current="page"]');
  await expect(current).toHaveText(last.name);
  await expect(current).toBeInViewport({ ratio: 1 });
});

test("le ruban marque la rubrique en cours", async ({ page }) => {
  await page.setViewportSize(PHONE);
  const current = ribbon(page).locator('[aria-current="page"]:visible');

  await page.goto("/bouquets");
  await expect(current).toHaveText("Tous les bouquets");
  await page.goto("/categories");
  await expect(current).toHaveText("Toutes");
  await page.goto("/cgv");
  await expect(ribbon(page).getByRole("link", { name: "Tous les bouquets" })).toBeVisible();
  await expect(current).toHaveCount(0);
});

test("la loupe ouvre un champ au focus sur toutes les pages", async ({ page }) => {
  await page.setViewportSize(PHONE);
  const field = page.getByRole("searchbox", { name: "Rechercher un bouquet" });

  for (const path of ["/", "/cgv", `/bouquets/${BOUQUETS[0].slug}`]) {
    await page.goto(path);
    const toggle = page.getByRole("button", { name: "Rechercher", exact: true });
    await toggle.click();
    await expect(field.first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(toggle).toBeFocused();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
  }

  await page.getByRole("button", { name: "Rechercher", exact: true }).click();
  await page.keyboard.type("rose");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/bouquets\?search=rose$/);
  await expect(page.getByRole("button", { name: "Fermer la recherche" })).toHaveCount(0);
});

test("refuser, accepter puis retirer arrête la mesure d'audience", async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await mockApi(page);
  const measures: string[] = [];
  page.on("request", (request) => {
    if (/googletagmanager|google-analytics/.test(request.url())) measures.push(request.url());
  });
  const disabled = () => page.evaluate(() => (window as unknown as Record<string, unknown>)["ga-disable-G-E2ETEST"]);
  const banner = page.getByRole("dialog", { name: "Gestion des cookies" });
  const choices = page.locator("#cookies");

  await page.goto("/politique-de-confidentialite");
  await expect(choices).toContainText("Vous n’avez pas encore choisi.");
  await banner.getByRole("button", { name: "Tout refuser" }).click();
  await expect(choices).toContainText("Mesure d’audience : refusée");
  expect(measures).toEqual([]);

  const change = async (button: string) => {
    await choices.getByRole("button", { name: "Gérer mes cookies" }).click();
    await page.getByRole("dialog", { name: "Préférences cookies" }).getByRole("button", { name: button }).click();
  };
  await change("Tout accepter");
  await expect(choices).toContainText("Mesure d’audience : acceptée");
  await expect.poll(() => measures.length).toBe(1);
  await page.evaluate(() => {
    document.cookie = "_ga=1; path=/";
    document.cookie = "_ga_E2ETEST=1; path=/";
  });

  await change("Tout refuser");
  await expect(choices).toContainText("Votre accord est retiré. La mesure d’audience est arrêtée.");
  await expect(page.getByText("Mesure d'audience arrêtée")).toBeVisible();
  expect(await disabled()).toBe(true);
  expect(await page.evaluate(() => document.cookie)).not.toContain("_ga");

  await page.reload();
  await expect(choices).toContainText("Mesure d’audience : refusée");
  await expect(banner).toHaveCount(0);
  expect(await disabled()).toBe(true);
  expect(measures).toHaveLength(1);
  await context.close();
});

test("la fenêtre des cookies garde le clavier et le rend à la fermeture", async ({ page }) => {
  await page.goto("/cgv");
  const opener = page.getByRole("contentinfo").getByRole("button", { name: "Gérer mes cookies" });
  // En vitrine comme en commande, le pied de page ou la page de confidentialité l'ouvre
  const trigger = (await opener.count()) ? opener : page.getByRole("button", { name: "Gérer mes cookies" }).first();
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Préférences cookies" });
  await expect(dialog).toBeVisible();

  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("chaque état de l'export propose une seule action", async ({ page }) => {
  const panel = page.locator("main [role=status], main [role=alert]").filter({ has: page.getByRole("heading") });
  const oneAction = async (title: string) => {
    await expect(panel.getByRole("heading", { name: title })).toBeVisible();
    await expect(panel.locator("a, button")).toHaveCount(1);
  };
  let answer: number | "offline" = 401;
  await page.route("**/api/gdpr/export", (route) =>
    answer === "offline"
      ? route.abort("internetdisconnected")
      : route.fulfill({ status: answer, json: answer === 200 ? { totalOrders: 1 } : {} }),
  );
  const open = async () => {
    await page.goto("/cgv");
    await page.goto("/politique-de-confidentialite/export#token=jeton");
    await page.getByRole("button", { name: "Télécharger mes données" }).click();
  };

  await page.goto("/politique-de-confidentialite/export");
  await oneAction("Lien incomplet");
  await open();
  await oneAction("Ce lien ne fonctionne plus");
  answer = 500;
  await open();
  await oneAction("Le téléchargement a échoué");
  answer = "offline";
  await open();
  await oneAction("Le téléchargement a échoué");
  await expect(panel).toContainText("Vérifiez votre connexion.");
  answer = 200;
  await page.getByRole("button", { name: "Réessayer" }).click();
  await oneAction("Fichier téléchargé");
});

test("un bouquet retiré propose les occasions et la boutique", async ({ page }) => {
  test.skip(ORDERING_OPEN, "Vitrine seulement");
  await page.setViewportSize(NARROW);
  const response = await page.goto("/bouquets/inconnu");
  expect(response?.status()).toBe(404);

  await expect(page.getByRole("heading", { name: "Trouver un bouquet similaire" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: CATEGORIES[0].name })).toBeVisible();
  const whatsapp = page.getByRole("main").getByRole("link", { name: "Écrire sur WhatsApp" });
  await expect(whatsapp).toHaveAttribute("href", /text=.*retiré|text=.*plus%20propos.*bouquets%2Finconnu/);
  await expect(page.getByRole("main").locator('a[href^="tel:"]')).toBeVisible();
  expect(await overflow(page)).toBe(0);
});

test("après une panne, « Réessayer » redemande la fiche", async ({ page }) => {
  test.skip(ORDERING_OPEN, "Vitrine seulement");
  await page.goto("/bouquets/panne-passagere");
  await expect(page.getByRole("heading", { name: "Une erreur est survenue" })).toBeVisible();
  await expect(page.getByText("Le bouquet ne s'affiche toujours pas ?")).toBeVisible();

  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(page.getByRole("heading", { level: 1, name: BOUQUETS[0].name })).toBeVisible();
});

test("le téléphone des réglages est le même dans les textes juridiques", async ({ page, api }) => {
  api.shopInfo.phone = "+216 99 888 777";

  for (const path of ["/contact", "/cgv", "/politique-de-confidentialite"]) {
    await page.goto(path);
    await expect(page.getByRole("main").getByRole("link", { name: /99 888 777/ }).first()).toBeVisible();
    await expect(page.getByRole("contentinfo").getByRole("link", { name: /99 888 777/ })).toBeVisible();
  }
});

test("sur un petit écran, les pages secondaires ne débordent pas", async ({ page }) => {
  // En commande, l'en-tête déborde déjà à 320 px : connu, hors de ce lot
  test.skip(ORDERING_OPEN, "Vitrine seulement");
  await page.setViewportSize(NARROW);
  for (const path of ["/cgv", "/politique-de-confidentialite", "/politique-de-confidentialite/export", "/x"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await overflow(page), path).toBe(0);
  }
});

test("passé le sommaire, la barre suit la lecture et le rouvre", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto("/cgv");
  await page.getByRole("main").getByRole("link", { name: /Réclamation/ }).click();
  await expect(page).toHaveURL(/#art-9$/);
  await expect(page.getByRole("heading", { name: /Article 9/ })).toBeFocused();

  const bar = page.getByRole("button", { name: /Sommaire, article en cours : Art\. 9/ });
  await expect(bar).toBeVisible();
  await bar.click();
  await page.getByRole("dialog", { name: "Sommaire" }).getByRole("link", { name: /Art\. 7/ }).click();
  await expect(page).toHaveURL(/#art-7$/);
  await expect(page.getByRole("heading", { name: /Article 7/ })).toBeFocused();
  await expect(page.getByRole("heading", { name: /Article 7/ })).toBeInViewport();
});

test("un nouvel échec garde l'écran et le focus sur « Réessayer »", async ({ page }) => {
  test.skip(ORDERING_OPEN, "Vitrine seulement");
  await page.goto("/bouquets/panne");
  const retry = page.getByRole("button", { name: "Réessayer" });
  const request = page.waitForRequest((r) => r.url().includes("/bouquets/panne"));
  await retry.focus();
  await page.keyboard.press("Enter");

  await request;
  await expect(retry).not.toHaveAttribute("aria-busy", "true");
  await expect(retry).toBeFocused();
});

test("un refus dans un onglet vaut dans les autres", async ({ browser }) => {
  const context = await browser.newContext();
  const open = async () => {
    const page = await context.newPage();
    await mockApi(page);
    await page.goto("/cgv");
    return page;
  };
  const first = await open();
  await first.getByRole("dialog", { name: "Gestion des cookies" }).getByRole("button", { name: "Tout accepter" }).click();
  const second = await open();
  const disabled = () => second.evaluate(() => (window as unknown as Record<string, unknown>)["ga-disable-G-E2ETEST"]);
  const saved = () => second.evaluate(() => JSON.parse(localStorage.getItem("cookie-consent")!).state.preferences);
  const prefs = (page: Page) => page.getByRole("dialog", { name: "Préférences cookies" });
  const manage = (page: Page) => page.getByRole("contentinfo").getByRole("button", { name: "Gérer mes cookies" }).click();

  await expect.poll(disabled).toBe(false);
  // La fenêtre du second onglet est déjà ouverte quand le premier refuse
  await manage(second);
  await manage(first);
  await prefs(first).getByRole("button", { name: "Tout refuser" }).click();

  await expect.poll(disabled).toBe(true);
  await expect(prefs(second).getByRole("switch", { name: "Analytiques" })).toHaveAttribute("aria-checked", "false");
  await prefs(second).getByRole("button", { name: "Enregistrer mes choix" }).click();
  expect(await saved()).toMatchObject({ analytics: false, marketing: false });
  await context.close();
});

test("l'en-tête tient sur les petits écrans", async ({ page }) => {
  await page.goto("/cgv");
  for (const width of [320, 360, 375, 390]) {
    await page.setViewportSize({ width, height: 700 });
    await expect.poll(() => overflow(page), { message: `${width} px` }).toBe(0);
  }
});

test("au sommaire, l'article choisi reste marqué même en bas de page", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1200 });
  await page.goto("/cgv");
  const contents = page.getByRole("navigation", { name: "Sommaire" });
  const current = contents.locator('[aria-current="true"]');

  await contents.getByRole("link", { name: /Art\. 14/ }).click();
  await expect(current).toHaveText(/Art\. 14/);
  await page.waitForTimeout(500);
  await expect(current).toHaveText(/Art\. 14/);

  // La lecture reprend la main au défilement suivant
  await page.mouse.wheel(0, -1500);
  await expect(current).not.toHaveText(/Art\. 14/);
});
