import type { Locator, Page } from "@playwright/test";
import { BOUQUETS, CATEGORIES, FACETS } from "./support/api";
import { ORDERING_OPEN } from "./support/env";
import { expect, test } from "./support/test";

// Textes que la vitrine formule sans rien promettre
const SAME_DAY = ORDERING_OPEN ? "Livrable aujourd'hui" : "Aujourd'hui à confirmer";
const SAME_DAY_FILTER = ORDERING_OPEN ? "Livrable aujourd'hui" : "Aujourd'hui, à confirmer";
const count = (total: number) => (ORDERING_OPEN ? `${total} bouquets disponibles` : `${total} bouquets`);

// Pages every visitor can reach, whatever the ordering mode.
const PUBLIC_PAGES = [
  { path: "/", heading: "Fleuriste à Djerba Offrez de la Beauté" },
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
    await expect(page.getByText(
        ORDERING_OPEN
          ? "Composés à la main, livrés avec soin à Djerba"
          : "La boutique confirme avec vous la disponibilité et le jour.",
        { exact: true },
      )).toBeVisible();

    for (const bouquet of BOUQUETS) {
      await expect(page.getByRole("heading", { name: bouquet.name })).toBeVisible();
    }
  });

  test("a promoted bouquet shows its struck price, the saving and its badge", async ({ page }) => {
    await page.goto("/bouquets");

    // Champetre: 65 TND instead of 85, with the free-text badge from the admin
    const card = page.getByRole("link", { name: /Champetre/ });
    await expect(card.locator("s")).toContainText("85,000 TND");
    await expect(card.getByText("−20,000 TND")).toBeVisible();
    await expect(card.getByText("Vase offert")).toBeVisible();

    // Neither a saving nor a badge on a bouquet without a promotion
    const plain = page.getByRole("link", { name: /Tendresse/ });
    await expect(plain.locator("s")).toHaveCount(0);
    await expect(plain.getByText("Vase offert")).toHaveCount(0);
  });

  test("the filters show how many bouquets each one matches", async ({ page }) => {
    await page.goto("/bouquets");

    // Counts come from the API's facets: 3 and 1 bouquets per category here
    await expect(page.getByRole("checkbox", { name: "Mariage (3)" })).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "Anniversaire (1)" })).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "Fête des Mères (0)" })).toBeVisible();
    // The price bands are the server's, with their own counts
    await expect(page.getByRole("checkbox", { name: "Moins de 60 DT (0)" })).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "60 – 100 DT (3)" })).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "Plus de 100 DT (1)" })).toBeVisible();
  });

  test("ticking a price band filters the list and the counters alike", async ({ page }) => {
    await page.goto("/bouquets");
    await expect(page.getByRole("checkbox", { name: "60 – 100 DT (3)" })).toBeVisible();

    const isBand = (request: { url(): string }) =>
      decodeURIComponent(request.url()).includes("priceRanges[]=60-99.99");
    const list = page.waitForRequest(
      (request) => isBand(request) && /\/bouquets\?/.test(request.url()),
    );
    const facets = page.waitForRequest(
      (request) => isBand(request) && request.url().includes("/bouquets/facets"),
    );
    await page.getByRole("checkbox", { name: "60 – 100 DT (3)" }).check();

    await list;
    await facets;
  });

  test("only the bouquets the API announces carry the same-day badge", async ({ page }) => {
    await page.goto("/bouquets");

    await expect(page.getByRole("link", { name: /Tendresse/ }).getByText(SAME_DAY)).toBeVisible();
    await expect(page.getByRole("link", { name: /Rosee du Matin/ }).getByText(SAME_DAY)).toHaveCount(0);
  });

  test("ticking same-day delivery filters the list and the counters alike", async ({ page }) => {
    await page.goto("/bouquets");
    // The counter comes from the facets, not from a copy of the rule
    const filter = page.getByRole("checkbox", { name: `${SAME_DAY_FILTER} (1)` });
    await expect(filter).toBeVisible();

    const isFiltered = (request: { url(): string }) =>
      request.url().includes("deliverableToday=true");
    const list = page.waitForRequest(
      (request) => isFiltered(request) && /\/bouquets\?/.test(request.url()),
    );
    const facets = page.waitForRequest(
      (request) => isFiltered(request) && request.url().includes("/bouquets/facets"),
    );
    await filter.check();
    await list;
    await facets;

    await expect(page.getByText(ORDERING_OPEN ? "1 bouquet disponible" : "1 bouquet", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: /Rosee du Matin/ })).toHaveCount(0);

    // The chip takes the filter off again
    await page.getByRole("button", { name: `Retirer le filtre ${SAME_DAY_FILTER}` }).click();
    await expect(page.getByText(count(4), { exact: true })).toBeVisible();
  });

  test("on a phone the filters open in a panel that the keyboard can leave", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/bouquets");
    const toggle = page.getByRole("button", { name: "Filtres" });
    await expect(page.getByRole("complementary", { name: "Filtres" })).toBeHidden();
    await toggle.click();

    const panel = page.getByRole("dialog", { name: "Filtres" });
    await panel.getByRole("checkbox", { name: /Rose/ }).check();
    await panel.getByRole("button", { name: "Voir 2 bouquets" }).click();

    await expect(panel).toBeHidden();
    await expect(toggle).toBeFocused();
    await expect(toggle).toContainText("1");

    await toggle.press("Enter");
    await expect(panel).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(toggle).toBeFocused();
  });

  test("ticking a colour sends its slug and keeps only the bouquets that carry it", async ({ page }) => {
    await page.goto("/bouquets");
    // Name, swatch and counter all come from the facets; a bouquet with two colours counts in both
    const rose = page.getByRole("checkbox", { name: "Rose (2)" });
    await expect(rose).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "Blanc (1)" })).toBeVisible();

    const isRose = (request: { url(): string }) =>
      decodeURIComponent(request.url()).includes("colors[]=rose");
    const list = page.waitForRequest(
      (request) => isRose(request) && /\/bouquets\?/.test(request.url()),
    );
    const facets = page.waitForRequest(
      (request) => isRose(request) && request.url().includes("/bouquets/facets"),
    );
    await rose.check();
    await list;
    await facets;

    await expect(page.getByText(count(2), { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: /Eclat Royal/ })).toHaveCount(0);

    // Colours add up (OR), and the chip takes one off again
    await page.getByRole("checkbox", { name: "Blanc (1)" }).check();
    await expect(page.getByRole("button", { name: "Retirer le filtre Blanc" })).toBeVisible();
    await page.getByRole("button", { name: "Retirer le filtre Rose" }).click();
    await expect(page.getByText(ORDERING_OPEN ? "1 bouquet disponible" : "1 bouquet", { exact: true })).toBeVisible();
  });

  test("clearing the filters while a chip is leaving does not bring its filter back", async ({ page }) => {
    // The chip only takes its filter off once its exit animation is over; a
    // "Tout effacer" pressed in between must stay final.
    await page.goto("/bouquets");
    await page.getByRole("checkbox", { name: "Rose (2)" }).check();
    const chip = page.getByRole("button", { name: "Retirer le filtre Rose" });
    await expect(chip).toBeVisible();

    await chip.click();
    await page.getByRole("button", { name: "Tout effacer" }).click();

    await expect(page.getByText(count(4), { exact: true })).toBeVisible();
    // Past the exit delay, nothing has been put back
    await page.waitForTimeout(500);
    await expect(chip).toHaveCount(0);
    await expect(page.getByRole("checkbox", { name: /Rose/ })).not.toBeChecked();
  });

  test("the map only loads after the visitor asks for it", async ({ page, api }) => {
    api.shopInfo = { ...api.shopInfo, address: "12 rue des Fleurs\nTunis, Tunisie" };
    const googleRequests: string[] = [];
    await page.route("https://www.google.com/**", (route) => {
      googleRequests.push(route.request().url());
      return route.fulfill({ contentType: "text/html", body: "<p>carte</p>" });
    });
    await page.goto("/contact");

    // Nothing is sent to Google, and no frame exists, until the visitor clicks
    const show = page.getByRole("button", { name: "Afficher la carte" });
    await show.scrollIntoViewIfNeeded();
    await expect(show).toBeVisible();
    await page.waitForTimeout(500);
    expect(googleRequests).toEqual([]);
    await expect(page.locator("iframe")).toHaveCount(0);

    // The outbound link follows the address from the shop settings
    const link = page.getByRole("link", { name: "Ouvrir dans Google Maps" });
    const href = (await link.getAttribute("href")) ?? "";
    expect(href).toContain("https://www.google.com/maps/search/?api=1&query=");
    expect(decodeURIComponent(href)).toContain("12 rue des Fleurs, Tunis, Tunisie");

    await show.click();
    await expect(page.locator("iframe[title='Boura by Cha sur Google Maps']")).toBeVisible();
    await expect(show).toHaveCount(0);
    expect(googleRequests.length).toBeGreaterThan(0);
  });

  test("the colour group is absent while no bouquet carries a colour", async ({ page }) => {
    await page.route("**/api/bouquets/facets*", (route) =>
      route.fulfill({ json: { ...FACETS, colors: [] } }),
    );
    await page.goto("/bouquets");

    await expect(page.getByRole("checkbox", { name: new RegExp(SAME_DAY_FILTER) })).toBeVisible();
    await expect(page.getByRole("group", { name: "Couleur" })).toHaveCount(0);
  });

  test("the list sorts on recent bouquets while there are too few orders", async ({ page }) => {
    await page.goto("/bouquets");

    await expect(page.getByRole("combobox", { name: "Trier les bouquets" })).toHaveText("Plus récents");
    // The choices exist only once the menu is open: "Popularité" is not among them
    await page.getByRole("combobox", { name: "Trier les bouquets" }).click();
    await expect(page.getByRole("option", { name: "Prix croissant" })).toBeVisible();
    await expect(page.getByRole("option", { name: "Popularité" })).toHaveCount(0);
  });

  test("the list loads on recent bouquets when the facets fail", async ({ page }) => {
    await page.route(
      (url) => url.pathname === "/api/bouquets/facets",
      (route) => route.fulfill({ status: 500, json: {} }),
    );
    await page.goto("/bouquets");

    // The bouquets do not wait for the facets, retries included
    await expect(page.getByRole("heading", { name: BOUQUETS[0].name })).toBeVisible({
      timeout: 3_000,
    });

    const newest = page.waitForRequest(
      (request) => /\/bouquets\?/.test(request.url()) && request.url().includes("sortBy=newest"),
    );
    await expect(page.getByText("Filtres de prix indisponibles.")).toBeVisible();
    await newest;
    await expect(page.getByRole("combobox", { name: "Trier les bouquets" })).toHaveText("Plus récents");
  });

  test("a chosen popularity sort survives a later facets failure", async ({ page }) => {
    let failing = false;
    await page.route(
      (url) => url.pathname === "/api/bouquets/facets",
      (route) =>
        failing
          ? route.fulfill({ status: 500, json: {} })
          : route.fulfill({ json: { ...FACETS, popularEnabled: true } }),
    );
    await page.goto("/bouquets");
    await expect(page.getByRole("combobox", { name: "Trier les bouquets" })).toHaveText("Popularité");

    failing = true;
    const list = page.waitForRequest(
      (request) => /\/bouquets\?/.test(request.url()) && request.url().includes("categories"),
    );
    await page.getByRole("checkbox", { name: "Mariage (3)" }).check();

    expect(new URL((await list).url()).searchParams.get("sortBy")).toBe("popular");
    await expect(page.getByText("Compteurs indisponibles.")).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Trier les bouquets" })).toHaveText("Popularité");
  });

  test("the list opens on popularity once the API has enough orders", async ({ page }) => {
    await page.route(
      (url) => url.pathname === "/api/bouquets/facets",
      (route) => route.fulfill({ json: { ...FACETS, popularEnabled: true } }),
    );
    const browserLists: string[] = [];
    page.on("request", (request) => {
      if (/\/api\/bouquets\?/.test(request.url())) browserLists.push(request.url());
    });
    await page.goto("/bouquets");

    // The server already asked for popularity, so the browser loads nothing
    await expect(page.getByRole("combobox", { name: "Trier les bouquets" })).toHaveText("Popularité");
    expect(browserLists).toEqual([]);

    // The visitor's own choice then wins
    const newest = page.waitForRequest(
      (request) => /\/bouquets\?/.test(request.url()) && request.url().includes("sortBy=newest"),
    );
    await page.getByRole("combobox", { name: "Trier les bouquets" }).click();
    await page.getByRole("option", { name: "Plus récents" }).click();
    await newest;
  });

  test("a product card opens the bouquet page", async ({ page }) => {
    const bouquet = BOUQUETS[0];
    await page.goto("/bouquets");
    await page.getByRole("link", { name: bouquet.name }).click();

    await expect(page).toHaveURL(new RegExp(`/bouquets/${bouquet.slug}$`));
    await expect(page.getByRole("heading", { level: 1, name: bouquet.name })).toBeVisible();
  });

  test("an unknown bouquet says so", async ({ page }) => {
    const response = await page.goto("/bouquets/inconnu");
    expect(response?.status()).toBe(404);

    await expect(
      page.getByRole("heading", { name: ORDERING_OPEN ? "Bouquet introuvable" : "Ce bouquet n'est plus proposé" }),
    ).toBeVisible();
  });

  test("an API failure is an error, not a missing bouquet", async ({ request }) => {
    const response = await request.get("/bouquets/panne");

    expect(response.status()).toBe(500);
  });

  test("each page has its own title and canonical address", async ({ request }) => {
    const head = async (path: string) => {
      const html = await (await request.get(path)).text();
      return {
        title: html.match(/<title>(.*?)<\/title>/)?.[1],
        canonical: html.match(/<link rel="canonical" href="(.*?)"/)?.[1],
      };
    };
    const [first, second] = BOUQUETS;

    expect(await head(`/bouquets/${first.slug}`)).toEqual({
      title: `${first.name}, livraison à Djerba | Boura`,
      canonical: `https://boura.tn/bouquets/${first.slug}`,
    });
    expect((await head(`/bouquets/${second.slug}`)).title).toBe(`${second.name}, livraison à Djerba | Boura`);
    expect((await head("/contact")).canonical).toBe("https://boura.tn/contact");
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("the bouquet page and the catalogue still show their content", async ({ page }) => {
      const bouquet = BOUQUETS[0];
      await page.goto(`/bouquets/${bouquet.slug}`);
      await expect(page.getByRole("heading", { level: 1, name: bouquet.name })).toBeVisible();
      await expect(page.getByText(bouquet.description)).toBeVisible();
      await expect(page.getByText("89,000 TND")).toBeVisible();
      await expect(page.getByRole("img", { name: bouquet.name })).toBeAttached();

      await page.goto("/bouquets");
      for (const { name } of BOUQUETS) {
        await expect(page.getByRole("heading", { name })).toBeAttached();
      }
    });
  });

  test("an occasion has its own page, reached from its former address too", async ({ page }) => {
    const [wedding, , mothersDay] = CATEGORIES;
    await page.goto(`/bouquets?category=${wedding.slug}`);

    await expect(page).toHaveURL(new RegExp(`/occasions/${wedding.slug}$`));
    await expect(page.getByRole("heading", { level: 1, name: "Bouquets Mariage", exact: true })).toBeVisible();
    await expect(page.getByText(wedding.description!)).toBeVisible();
    await expect(page.getByText(count(3), { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: /Eclat Royal/ })).toHaveCount(0);

    // "Tout effacer" keeps the page on its occasion
    await page.getByRole("checkbox", { name: /Rose/ }).check();
    await page.getByRole("button", { name: "Tout effacer" }).click();
    await expect(page.getByText(count(3), { exact: true })).toBeVisible();

    // From one occasion to the next. Name and slug differ for this one.
    await page.getByRole("complementary", { name: "Filtres" }).getByRole("link", { name: mothersDay.name }).click();
    await expect(page).toHaveURL(/\/occasions\/fete-des-meres$/);
    await expect(page.getByRole("heading", { level: 1, name: "Bouquets Fête des Mères" })).toBeVisible();
    // Nothing was filtered: an empty occasion offers a custom bouquet instead
    if (ORDERING_OPEN) await expect(page.getByText("Aucun bouquet ne correspond")).toBeVisible();
    else await expect(page.getByRole("heading", { name: "Une composition sur mesure" })).toBeVisible();
  });

  test("search engines get one address per occasion, and none for the empty ones", async ({ request }) => {
    const redirect = await request.get("/bouquets?category=mariage", { maxRedirects: 0 });
    expect(redirect.status()).toBe(308);

    const html = await (await request.get("/occasions/mariage")).text();
    expect(html).toContain("<title>Bouquets Mariage à Djerba | Boura</title>");
    expect(html).toContain('<link rel="canonical" href="https://boura.tn/occasions/mariage"');
    expect(html).toContain('"@type":"BreadcrumbList"');
    expect(html).not.toContain('content="noindex, follow"');
    expect(await (await request.get("/occasions/fete-des-meres")).text()).toContain('content="noindex, follow"');

    expect((await request.get("/occasions/inconnue")).status()).toBe(404);
    expect((await request.get("/bouquets?page=99")).status()).toBe(404);
  });

  test("no page links to a missing route", async ({ page, request }) => {
    await page.goto("/");
    const hrefs = await page
      .locator('a[href^="/"]')
      .evaluateAll((links) => [...new Set(links.map((a) => a.getAttribute("href")!.split(/[?#]/)[0]))]);

    for (const href of hrefs) {
      // Redirects count as found: that is how closed ordering routes answer.
      const response = await request.get(href);
      expect(response.status(), href).toBe(200);
    }
  });

  test("the delivery page lists prices, hours and the payment means really offered", async ({ page }) => {
    await page.goto("/livraison");
    const zones = page.getByRole("region", { name: "Zones et frais" });

    await expect(zones.getByRole("listitem").filter({ hasText: "Midoun" })).toContainText("10,000 TND");
    await expect(
      zones.getByRole("link", { name: ORDERING_OPEN ? "Appelez-nous." : /Appeler le/ }),
    ).toHaveAttribute("href", "tel:+21627273760");
    await expect(
      page.getByRole("region", { name: ORDERING_OPEN ? "Créneaux et délais" : "Horaires habituels" }),
    ).toContainText("Tous les jours");
    await expect(page.getByText("Paiement : espèces à la remise, en boutique, virement ou mandat.")).toBeVisible();
    await expect(page.getByText(/frais supplémentaires/)).toHaveCount(0);
  });

  test("a data export link downloads the file, or asks for a new link", async ({ page }) => {
    await page.route("**/api/gdpr/export", (route) => route.fulfill({ json: { totalOrders: 1 } }));
    await page.goto("/politique-de-confidentialite/export#token=jeton");
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Télécharger mes données" }).click();

    expect((await download).suggestedFilename()).toBe("mes-donnees-boura.json");
    await expect(page.getByRole("heading", { name: "Fichier téléchargé" })).toBeVisible();

    await page.goto("/politique-de-confidentialite/export");
    await expect(page.getByRole("heading", { name: "Lien incomplet" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Recevoir un nouveau lien" })).toBeVisible();
  });

  test("categories page lists every category", async ({ page }) => {
    await page.goto("/categories");

    for (const category of CATEGORIES) {
      await expect(page.getByRole("heading", { name: category.name })).toBeVisible();
    }

    await expect(page.getByText("3 bouquets · dès 65,000 TND")).toBeVisible();
    await expect(page.getByText("1 bouquet · dès 120,000 TND")).toBeVisible();
    // The third category has no available bouquet: no count line at all.
    await expect(page.getByText(/\d+ bouquets? ·|^\d+ bouquets?$/)).toHaveCount(2);
  });

  test("the cookie preferences open, save and give the focus back", async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto("/cgv");

    await page.getByRole("button", { name: "Personnaliser" }).click();
    const dialog = page.getByRole("dialog", { name: "Préférences cookies" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("switch", { name: "Nécessaires" })).toBeDisabled();

    const analytics = dialog.getByRole("switch", { name: "Analytiques" });
    await expect(analytics).toHaveAttribute("aria-checked", "false");
    await analytics.click();
    await expect(analytics).toHaveAttribute("aria-checked", "true");

    await dialog.getByRole("button", { name: "Enregistrer mes choix" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole("dialog", { name: "Gestion des cookies" })).toHaveCount(0);
    await context.close();
  });

  test("an unknown address shows the not-found page", async ({ page }) => {
    const response = await page.goto("/cette-page-n-existe-pas");

    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1, name: "Page introuvable" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Voir les bouquets" })).toHaveAttribute("href", "/bouquets");
  });

  test("home sections below the fold appear as they scroll into view", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    const title = page.getByRole("heading", { name: ORDERING_OPEN ? "Comment ça marche ?" : "Comment commander ?" });
    const section = title.locator("xpath=..");

    await expect(section).toHaveCSS("opacity", "0");
    await title.scrollIntoViewIfNeeded();
    await expect(section).toHaveCSS("opacity", "1");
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

  test("the bouquet page offers to add it to the cart", async ({ page }) => {
    await page.goto(`/bouquets/${BOUQUETS[0].slug}`);

    await expect(page.getByRole("button", { name: "Ajouter au panier" })).toBeVisible();
    await expect(page.getByText("Commander par téléphone")).toHaveCount(0);
  });

  test("the announcement page gives way to the catalogue", async ({ page }) => {
    await page.goto("/commande-en-ligne");

    await expect(page).toHaveURL(/\/bouquets$/);
  });

  test("the footer lists the payment means the shop offers", async ({ page }) => {
    await page.goto("/cgv");
    const footer = page.getByRole("contentinfo");

    for (const mean of ["Paiement à la livraison", "En boutique", "Virement bancaire", "Mandat"]) {
      await expect(footer.getByText(mean, { exact: true })).toBeVisible();
    }
  });

  test("header links to the cart and to order tracking", async ({ page }) => {
    await page.goto("/cgv");
    const header = page.getByRole("banner");

    await expect(header.getByRole("link", { name: "Panier" })).toBeVisible();
    await expect(header.getByRole("link", { name: "Suivre ma commande" })).toBeVisible();
  });
});

test.describe("ordering closed", () => {
  test.skip(ORDERING_OPEN, "ordering is open in this run");

  for (const path of ["/panier", "/checkout"]) {
    test(`${path} redirects to the announcement`, async ({ page }) => {
      await page.goto(path);

      await expect(page).toHaveURL(/\/commande-en-ligne$/);
    });
  }

  // Orders already placed keep their tracking once ordering is closed again
  test("the tracking pages stay reachable", async ({ page }) => {
    await page.goto("/order-verify");
    await expect(page.getByRole("heading", { level: 1, name: "Vérifier ma commande" })).toBeVisible();

    // Without its token the confirmation page sends to the e-mail check, not to the announcement
    await page.goto("/order-confirmation/BOU-1");
    await expect(page).toHaveURL(/\/order-verify\?orderNumber=BOU-1$/);
    await expect(page.getByRole("heading", { level: 1, name: "Vérifier ma commande" })).toBeVisible();
  });

  test("header has no cart and no order tracking", async ({ page }) => {
    await page.goto("/cgv");
    const header = page.getByRole("banner");

    await expect(header.getByRole("link", { name: "Panier" })).toHaveCount(0);
    await expect(header.getByRole("link", { name: "Suivre ma commande" })).toHaveCount(0);
  });

  const bar = (page: Page) => page.locator("[data-sticky-contact]");
  const whatsappText = async (link: Locator) =>
    decodeURIComponent((await link.getAttribute("href"))!.split("?text=")[1]);
  const fillContact = async (page: Page, subject = "Question") => {
    await page.getByLabel("Nom complet").fill("Amel Test");
    await page.getByLabel("Email").fill("amel@example.com");
    await page.getByLabel("Sujet").fill(subject);
    await page.getByLabel("Message").fill("Bonjour, une question.");
  };

  test("the bouquet page offers WhatsApp and a call, with a ready message", async ({ page }) => {
    const bouquet = BOUQUETS[0];
    await page.goto(`/bouquets/${bouquet.slug}`);
    const main = page.getByRole("main");

    await expect(page.getByRole("button", { name: "Ajouter au panier" })).toHaveCount(0);
    await expect(main.getByRole("link", { name: "Appeler la boutique" })).toHaveAttribute("href", "tel:+21627273760");
    const whatsapp = main.getByRole("link", { name: "Demander sur WhatsApp" }).first();
    expect(await whatsappText(whatsapp)).toBe(
      [
        "Bonjour Boura, je souhaite demander la disponibilité de ce bouquet :",
        bouquet.name,
        "Prix affiché : 89,000 TND",
        `https://boura.tn/bouquets/${bouquet.slug}`,
      ].join("\n"),
    );
    await expect(main.getByRole("link", { name: "Écrire un message à propos de ce bouquet" })).toHaveAttribute(
      "href",
      `/contact?bouquet=${bouquet.slug}`,
    );
  });

  test("a same-day bouquet asks to be confirmed, not booked", async ({ page }) => {
    await page.goto("/bouquets/tendresse");

    await expect(page.getByText("Livrable aujourd'hui, à confirmer avec l'atelier")).toBeVisible();
    const whatsapp = page.getByRole("main").getByRole("link", { name: "Demander sur WhatsApp" }).first();
    expect(await whatsappText(whatsapp)).toContain("ce bouquet peut-il être livré aujourd'hui ?");
  });

  test("on a phone the contact bar shows only while the buttons are off screen", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await page.goto(`/bouquets/${BOUQUETS[0].slug}`);

    // Les boutons de la page dépassés, le prix aussi : la barre prend le relais
    await page.locator("#bouquet-actions").evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().bottom + 40));
    await expect(bar(page)).toBeVisible();
    await page.locator("#bouquet-actions").evaluate((el) => el.scrollIntoView({ block: "center" }));
    await expect(bar(page)).toBeHidden();

    // Tout en bas, elle reste au-dessus du pied de page
    await page.getByRole("contentinfo").evaluate((el) => el.scrollIntoView());
    const footer = (await page.getByRole("contentinfo").boundingBox())!;
    const box = await bar(page).boundingBox();
    if (box) expect(box.y + box.height).toBeLessThanOrEqual(footer.y + 1);
  });

  for (const [width, height] of [[320, 568], [375, 667], [390, 844], [430, 932], [768, 900]]) {
    test(`the contact bar never covers the price at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(`/bouquets/${BOUQUETS[0].slug}`);
      await page.waitForLoadState("networkidle");
      const price = page.locator("#bouquet-price");
      await expect(price).toContainText("89,000 TND");

      // Au chargement puis tout au long du défilement
      const covered = () =>
        page.evaluate(() => {
          const price = document.querySelector("#bouquet-price")!.getBoundingClientRect();
          const bar = document.querySelector("[data-sticky-contact]")!;
          if (getComputedStyle(bar).visibility === "hidden") return false;
          const box = bar.getBoundingClientRect();
          return price.bottom > box.top && price.top < box.bottom;
        });
      for (let step = 0; step <= 20; step++) {
        await page.evaluate((y) => window.scrollTo(0, y), step * 80);
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        await expect.poll(covered, { message: `défilement ${step * 80}` }).toBe(false);
      }
    });
  }

  // Sous 640 px de haut, l'en-tête seul occupe la moitié de l'écran : non garanti
  for (const [width, height] of [[320, 700], [375, 667], [390, 844], [430, 932], [768, 900]]) {
    test(`the price is on the first screen at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(`/bouquets/${BOUQUETS[0].slug}`);
      await expect(page.locator("#bouquet-price")).toContainText("89,000 TND");
      await expect(page.locator("#bouquet-price")).toBeInViewport({ ratio: 1 });
    });
  }

  for (const width of [320, 375, 390, 768]) {
    test(`nothing scrolls sideways on a ${width}px screen`, async ({ page }) => {
      await page.setViewportSize({ width, height: 667 });
      for (const path of ["/", "/bouquets", `/bouquets/${BOUQUETS[0].slug}`, "/categories", "/occasions/mariage", "/occasions/inconnue", "/livraison", "/commande-en-ligne", "/contact"]) {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(width);
      }
    });
  }

  test("the occasion and budget chosen on the home page filter the catalogue", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("main").locator("label", { hasText: "Mariage" }).click();
    await page.getByRole("button", { name: "60 – 100" }).click();
    await page.getByRole("button", { name: "Découvrir les bouquets" }).click();

    await expect(page).toHaveURL(/\/occasions\/mariage\?prix=60-99\.99$/);
    await expect(page.getByRole("heading", { level: 1, name: "Bouquets Mariage" })).toBeVisible();
    await expect(page.getByRole("checkbox", { name: /60 – 100 DT/ })).toBeChecked();
  });

  test("an unknown budget in the address is dropped", async ({ page }) => {
    await page.goto("/bouquets?prix=1-2");

    await expect(page.getByText(count(4), { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /Retirer le filtre/ })).toHaveCount(0);
  });

  test("the contact page offers direct channels and sends a message", async ({ page }) => {
    await page.goto("/contact");
    const main = page.getByRole("main");

    await expect(main.getByRole("link", { name: /Appeler/ })).toHaveAttribute("href", "tel:+21627273760");
    await expect(main.getByRole("link", { name: "Écrire sur WhatsApp" })).toHaveAttribute(
      "href",
      /^https:\/\/wa\.me\/21627273760/,
    );
    await expect(main.getByRole("link", { name: "Instagram" })).toBeVisible();
    await expect(main.getByText("Nous vous répondons sous 24 h.")).toBeVisible();

    await fillContact(page);
    await page.getByRole("button", { name: "Envoyer le message" }).click();

    await expect(page.getByRole("status")).toContainText("Message envoyé");
    await expect(page.getByLabel("Nom complet")).toHaveValue("");
  });

  test("a missing field is pointed out and takes the focus", async ({ page }) => {
    await page.goto("/contact");
    await page.getByRole("button", { name: "Envoyer le message" }).click();

    await expect(page.getByText("Écrivez votre nom.")).toBeVisible();
    await expect(page.getByLabel("Nom complet")).toBeFocused();
    await expect(page.getByLabel("Nom complet")).toHaveAttribute("aria-invalid", "true");
  });

  test("the chosen bouquet follows the visitor to the contact page, and can be removed", async ({ page }) => {
    const bouquet = BOUQUETS[0];
    await page.goto(`/contact?bouquet=${bouquet.slug}`);
    const main = page.getByRole("main");

    await expect(page.getByLabel("Sujet")).toHaveValue(`Demande pour « ${bouquet.name} »`);
    expect(await whatsappText(main.getByRole("link", { name: "Demander sur WhatsApp" }))).toContain(bouquet.name);

    await page.getByRole("button", { name: "Ne plus joindre ce bouquet" }).click();
    await expect(page.getByLabel("Sujet")).toHaveValue("");
    expect(await whatsappText(main.getByRole("link", { name: "Écrire sur WhatsApp" }))).toBe(
      "Bonjour Boura, je souhaite commander un bouquet.",
    );
  });

  test("an undelivered message is reported, kept, and can leave another way", async ({ page }) => {
    let posts = 0;
    await page.route("**/api/email", async (route) => {
      posts += 1;
      await new Promise((resolve) => setTimeout(resolve, 500));
      await route.fulfill({
        status: 503,
        headers: { "Access-Control-Allow-Origin": "*" },
        json: { statusCode: 503, message: ["Une erreur interne est survenue"] },
      });
    });
    await page.goto("/contact");
    await fillContact(page);
    // Un double appui n'envoie qu'une fois
    await page.getByRole("button", { name: "Envoyer le message" }).dblclick();

    const alert = page.getByRole("main").getByRole("alert");
    await expect(alert).toContainText("Votre message n’est pas parti.");
    expect(posts).toBe(1);
    const whatsapp = await whatsappText(alert.getByRole("link", { name: "Continuer sur WhatsApp" }));
    expect(whatsapp).toBe("Bonjour Boura,\nQuestion\nBonjour, une question.");
    await expect(alert.getByRole("link", { name: "Appeler la boutique" })).toHaveAttribute("href", "tel:+21627273760");
    await expect(page.getByRole("button", { name: "Réessayer l’envoi" })).toBeVisible();
    await expect(page.getByLabel("Message")).toHaveValue("Bonjour, une question.");
  });

  test("the shop details come from the API, not from the code", async ({ page, api }) => {
    api.shopInfo = {
      ...api.shopInfo,
      phone: "+216 99 888 777",
      email: "bonjour@exemple.tn",
      hours: "Tous les jours : 8h - 20h",
    };
    await page.goto("/contact");

    await expect(page.getByRole("main").getByRole("link", { name: /Appeler/ })).toHaveAttribute("href", "tel:+21699888777");
    await expect(page.getByRole("main").getByRole("link", { name: "Écrire sur WhatsApp" })).toHaveAttribute("href", /wa\.me\/21699888777/);
    await expect(page.getByRole("main").getByText("Tous les jours : 8h - 20h")).toBeVisible();
    await expect(page.getByRole("main").getByRole("link", { name: "bonjour@exemple.tn" })).toBeVisible();
    await expect(page.getByRole("contentinfo").getByRole("link", { name: "bonjour@exemple.tn" })).toBeVisible();
  });

  test("the ordering page puts the contact first and leads to the collection", async ({ page }) => {
    await page.goto("/commande-en-ligne");
    const main = page.getByRole("main");

    await expect(page.getByRole("heading", { level: 1, name: "Comment commander ?" })).toBeVisible();
    await expect(main.getByRole("link", { name: "Écrire sur WhatsApp" })).toBeVisible();
    await expect(main.getByRole("link", { name: /Appeler le/ })).toHaveAttribute("href", "tel:+21627273760");
    await expect(main.getByRole("link", { name: "Voir les bouquets" })).toBeVisible();
  });

  test("footer has no order tracking and no terms of sale", async ({ page }) => {
    await page.goto("/");
    const footer = page.getByRole("contentinfo");

    await expect(footer.getByRole("link", { name: "Suivre ma commande" })).toHaveCount(0);
    await expect(footer.getByRole("link", { name: "CGV" })).toHaveCount(0);
  });

  test("product cards offer no add-to-cart", async ({ page }) => {
    await page.goto("/bouquets");
    const card = page.getByRole("link", { name: BOUQUETS[0].name });

    await expect(card).toBeVisible();
    await expect(card.getByRole("button")).toHaveCount(0);
  });
});

test("la page de la seconde boutique n'existe pas tant qu'elle n'est pas proposée", async ({ page }) => {
  const response = await page.goto("/houmt-souk");

  expect(response?.status()).toBe(404);
});
