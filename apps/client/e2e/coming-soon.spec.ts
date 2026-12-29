import { expect, test } from "@playwright/test";
import { prelaunchShopInfo } from "../src/lib/prelaunch-shop-info";
import { SITE } from "../src/lib/site";
import { ADMIN_PHONE } from "./support/env";

// The build made with COMING_SOON_ENABLED=true: one page at every address.
const PATHS = [
  "/", "/bouquets", "/bouquets/rosee-du-matin", "/panier", "/panier/", "/checkout",
  "/order-verify", "/order-confirmation/BOU-1", "/cgv", "/politique-de-confidentialite/export",
  "/nimporte/quoi", "/ancienne-page.php",
];

for (const path of PATHS) {
  test(`${path} shows the pre-launch page and nothing of the shop`, async ({ page }) => {
    const requests: string[] = [];
    page.on("request", (request) => requests.push(request.url()));
    const response = await page.goto(path, { waitUntil: "networkidle" });

    expect(response?.status()).toBe(200);
    expect(response?.request().redirectedFrom()).toBeNull();
    expect(response?.headers()["x-robots-tag"]).toBe(path === "/" ? undefined : "noindex");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bientôt en fleurs.");
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://boura.tn");

    expect(await response!.text()).not.toMatch(/panier|Rosee du Matin|\/categories|"\/bouquets/i);
    expect(requests.filter((url) => url.includes("/api/"))).toEqual([]);
    expect(requests.filter((url) => /coming-soon-(paysage|portrait)/.test(url))).toHaveLength(1);
  });
}

test("the contact links open the right numbers, with the message ready", async ({ page }) => {
  await page.goto("/");

  const whatsapp = new URL((await page.getByRole("link", { name: "Commander sur WhatsApp" }).getAttribute("href"))!);
  expect(whatsapp.origin + whatsapp.pathname).toBe("https://wa.me/21655111222");
  expect(whatsapp.searchParams.get("text")).toBe(
    "Bonjour Boura, je souhaite commander un bouquet de fleurs. Pourriez-vous me renseigner sur les compositions disponibles ?",
  );
  await expect(page.getByRole("link", { name: `Nous appeler au ${ADMIN_PHONE}` })).toHaveAttribute("href", "tel:+21655111222");
});

test("an API outage never replaces the shop's details with the fallback ones", async () => {
  const down = () => Promise.reject(new Error("API 503"));

  // While building there is no earlier page to keep
  await expect(prelaunchShopInfo(down, "phase-production-build")).resolves.toBe(SITE);
  // Afterwards the error makes Next.js keep the last good page
  await expect(prelaunchShopInfo(down, "phase-production-server")).rejects.toThrow("API 503");
});

test("a missing file is a 404, not the pre-launch page", async ({ request }) => {
  for (const file of ["/_next/static/chunks/absent.js", "/images/absent.webp", "/absent.css"]) {
    expect((await request.get(file)).status(), file).toBe(404);
  }
});

test("the page describes the shop to search engines", async ({ request }) => {
  const html = await (await request.get("/")).text();
  expect(html).toContain('"@type":"Florist"');
  expect(html).toContain(ADMIN_PHONE);
  expect(html).toContain('"latitude":33.8081233,"longitude":10.991475');
});

test("static files and the sitemap stay reachable, without the catalogue", async ({ request }) => {
  for (const file of ["/robots.txt", "/logo.svg", "/favicon.ico", "/images/coming-soon-partage.jpg"]) {
    const response = await request.get(file);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).not.toContain("text/html");
  }
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap.match(/<loc>[^<]*/g)).toEqual(["<loc>https://boura.tn"]);
});

for (const [width, height] of [[1440, 900], [390, 844], [320, 568], [844, 390], [640, 360], [320, 256]]) {
  test(`nothing overflows at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const cut = await page.locator("h1, p, a").evaluateAll((elements) =>
      elements.filter((element) => {
        const { left, right } = element.getBoundingClientRect();
        return left < 0 || right > window.innerWidth;
      }).length,
    );
    expect(cut).toBe(0);
  });
}

test("every link is reached with the keyboard, in order, with a visible ring", async ({ page }) => {
  await page.goto("/");
  for (const name of [/WhatsApp/, /Nous appeler/, "Instagram", "Facebook"]) {
    await page.keyboard.press("Tab");
    const link = page.getByRole("link", { name });
    await expect(link).toBeFocused();
    // Propriété par propriété : l'écriture du raccourci change d'un navigateur à l'autre
    await expect(link).toHaveCSS("outline-width", "2px");
    await expect(link).toHaveCSS("outline-style", "solid");
    await expect(link).toHaveCSS("outline-color", "rgb(29, 92, 90)");
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
});

test("reduced motion shows a still and complete page", async ({ page }) => {
  await page.goto("/");
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await expect(page.locator("main p").first()).toHaveCSS("opacity", "1");
});
