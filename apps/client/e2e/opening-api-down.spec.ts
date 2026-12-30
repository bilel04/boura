import { expect, test } from "./support/test";

// Le serveur Next.js n'obtient pas les coordonnées (E2E_API_DOWN) ; le navigateur, lui,
// interroge la simulation : c'est la page gardée en cache pendant une panne.
const bar = "complementary";
const name = "Ouverture de Boura Houmt Souk";

test("page préparée pendant une panne : la barre revient dès que l'API répond", async ({ page, api, request }) => {
  Object.assign(api.shopInfo, {
    houmtSoukActive: "true",
    houmtSoukAddress: "Marina Houmt Souk",
    houmtSoukOpeningDate: "2027-01-10",
    houmtSoukOpeningStart: "11:00",
    houmtSoukOpeningEnd: "17:00",
  });
  await page.clock.install({ time: new Date("2027-01-05T12:00:00+01:00") });
  expect(await (await request.get("/contact")).text()).not.toContain(name);

  await page.goto("/contact");
  await expect(page.getByRole(bar, { name })).toContainText("J-5");
});

test("API en panne : aucune annonce, le reste du site s'affiche", async ({ page }) => {
  await page.route("**/api/shop-info", (route) => route.fulfill({ status: 503, json: {} }));
  await page.goto("/contact");

  await expect(page.getByRole("contentinfo")).toBeVisible();
  await expect(page.getByRole(bar, { name })).toHaveCount(0);
});
