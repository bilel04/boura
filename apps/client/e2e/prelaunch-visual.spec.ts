import { test } from "@playwright/test";
import { capture, VISUAL_NOW } from "./support/capture";

// La seule page du pré-lancement ; les autres adresses la reprennent (coming-soon.spec.ts)
test("pre-lancement", async ({ page }) => {
  await page.route(/googletagmanager\.com|google-analytics\.com/, (route) => route.abort());
  await page.clock.setFixedTime(VISUAL_NOW);
  await page.goto("/");
  await capture(page, "pre-lancement");
});
