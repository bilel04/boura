import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

// Une date fixe : calendrier, créneaux et délais ne changent pas d'un jour à l'autre
export const VISUAL_NOW = new Date("2026-12-15T10:00:00+01:00");

/** L'année du pied de page vient du serveur, que l'horloge du navigateur ne règle pas. */
async function freezeYear(page: Page) {
  await page.evaluate(() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      node.nodeValue = node.nodeValue!.replace(/© \d{4}/, "© 2026");
    }
  });
}

/** Attend les polices et les images de ce qui est à l'écran. */
async function settle(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.waitForFunction(() => Array.from(document.images).every((img) => img.complete || img.loading === "lazy"));
}

export async function capture(page: Page, name: string) {
  // Walk down the page so lazy images start loading, then wait for all of them.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    window.scrollTo(0, 0);
  });
  await settle(page);
  await page.waitForFunction(() => Array.from(document.images).every((img) => img.complete));
  await freezeYear(page);
  await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: true, animations: "disabled" });
}

/** Ce qui est à l'écran seulement : en-tête, fenêtre, bandeau. */
export async function captureScreen(page: Page, name: string) {
  await settle(page);
  await freezeYear(page);
  await expect(page).toHaveScreenshot(`${name}.png`, { animations: "disabled" });
}
