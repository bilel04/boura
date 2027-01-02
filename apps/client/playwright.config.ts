import { defineConfig, devices } from "@playwright/test";
import { COMING_SOON, MOCK_API_URL, ORDERING_OPEN } from "./e2e/support/env";

// NEXT_PUBLIC_* is inlined at build time, so each ordering mode is its own
// build. It goes to a separate directory because Next refuses two instances
// sharing one, and `pnpm dev` already owns .next.
const port = COMING_SOON ? 3103 : ORDERING_OPEN ? 3101 : 3102;
const baseURL = `http://localhost:${port}`;

// Les références visuelles de chaque mode sont distinctes. Un autre dossier
// (E2E_SNAPSHOT_DIR) reçoit des captures à examiner, sans toucher aux références.
const MODE = COMING_SOON ? "coming-soon" : ORDERING_OPEN ? "open" : "closed";
const SNAPSHOTS = process.env.E2E_SNAPSHOT_DIR || "__screenshots__";

const VISUAL_SPEC = COMING_SOON ? "**/prelaunch-visual.spec.ts" : "**/visual.spec.ts";
// Même langue d'interface et même rendu du texte d'une machine à l'autre
const VISUAL = {
  ...devices["Desktop Chrome"],
  colorScheme: "light" as const,
  deviceScaleFactor: 1,
  launchOptions: { args: ["--lang=fr-FR", "--font-render-hinting=none"] },
};

// Chrome complet pour les parcours : la version allégée sans écran se fige parfois
// en CI pendant un défilement. Les captures visuelles la gardent (références).
const BROWSER = { ...devices["Desktop Chrome"], channel: "chromium" };

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./e2e/.results",
  // Le pré-lancement lit l'API en compilant : son serveur démarre avec ceux de `webServer`
  globalSetup: COMING_SOON ? undefined : "./e2e/support/server.ts",
  snapshotPathTemplate: `{testDir}/${SNAPSHOTS}/${MODE}/{projectName}/{arg}{ext}`,
  // Une référence ne s'écrit que sur demande (--update-snapshots), jamais parce qu'elle manque
  updateSnapshots: "none",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  // En CI, les échecs apparaissent aussi en annotations du passage
  reporter: process.env.CI ? [["list"], ["github"]] : [["list"]],
  // The first navigations hit a server that has just started.
  expect: { timeout: 15_000 },
  use: {
    baseURL,
    locale: "fr-FR",
    timezoneId: "Africa/Tunis",
    trace: "retain-on-failure",
    // Scroll reveals would leave the lower half of full-page captures blank.
    reducedMotion: "reduce",
  },
  projects: [
    {
      name: "smoke",
      testIgnore: /(visual|coming-soon|opening|opening-api-down)\.spec\.ts/,
      use: BROWSER,
    },
    {
      name: "opening",
      testMatch: /opening\.spec\.ts/,
      use: BROWSER,
    },
    {
      name: "api-down",
      testMatch: /opening-api-down\.spec\.ts/,
      use: BROWSER,
    },
    {
      name: "coming-soon",
      testMatch: "**/coming-soon.spec.ts",
      use: BROWSER,
    },
    {
      name: "desktop",
      testMatch: VISUAL_SPEC,
      use: { ...VISUAL, viewport: { width: 1440, height: 900 } },
    },
    {
      name: "mobile",
      testMatch: VISUAL_SPEC,
      use: { ...VISUAL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
  ],
  webServer: [
    ...(COMING_SOON
      ? [{ command: "node e2e/support/shop-info-api.mjs", url: `${MOCK_API_URL}/shop-info`, reuseExistingServer: false }]
      : []),
    {
      // Sans cela, les réponses gardées par Next.js passeraient d’un mode à l’autre
      command: `node -e "fs.rmSync('.next-e2e/cache/fetch-cache',{recursive:true,force:true})" && pnpm exec next build && pnpm exec next start -p ${port}`,
      url: baseURL,
      timeout: 300_000,
      reuseExistingServer: false,
      env: {
        NEXT_DIST_DIR: ".next-e2e",
        NEXT_PUBLIC_ORDERING_ENABLED: String(ORDERING_OPEN),
        COMING_SOON_ENABLED: String(COMING_SOON),
        NEXT_PUBLIC_API_URL: MOCK_API_URL,
        API_URL: MOCK_API_URL,
        INTERNAL_API_SECRET: "e2e-fixture-only",
        // Un faux identifiant : le script de mesure est simulé (e2e/support/api.ts)
        NEXT_PUBLIC_GA_ID: "G-E2ETEST",
      },
    },
  ],
});
