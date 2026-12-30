import { defineConfig } from "@playwright/test";

// Fonctions pures : ni navigateur ni serveur. Configuration à part, car les
// serveurs de playwright.config.ts démarrent pour tous ses projets.
export default defineConfig({
  testDir: "./unit",
  outputDir: "./unit/.results",
  forbidOnly: !!process.env.CI,
  reporter: [["list"]],
});
