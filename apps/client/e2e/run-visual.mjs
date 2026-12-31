// Les trois modes l'un après l'autre : chacun a sa compilation et ses références.
// Tous sont exécutés ; la commande échoue si l'un d'eux échoue.
// --candidates : captures à examiner dans e2e/.candidates, références intactes.
import { spawnSync } from "node:child_process";

const MODES = {
  closed: { E2E_ORDERING: "closed" },
  open: {},
  "coming-soon": { E2E_COMING_SOON: "true" },
};

const args = process.argv.slice(2);
const only = args.find((arg) => arg in MODES);
const candidates = args.includes("--candidates");
const passed = args.filter((arg) => !(arg in MODES) && arg !== "--candidates");
const failed = [];

for (const [mode, env] of Object.entries(MODES)) {
  if (only && mode !== only) continue;
  console.log(`\n=== Visuel : ${mode} ===`);
  const result = spawnSync(
    "pnpm",
    ["exec", "playwright", "test", "--project=desktop", "--project=mobile", ...passed, ...(candidates ? ["--update-snapshots=all"] : [])],
    {
      stdio: "inherit",
      shell: process.platform === "win32",
      env: { ...process.env, ...env, ...(candidates && { E2E_SNAPSHOT_DIR: ".candidates" }) },
    },
  );
  if (result.status !== 0) failed.push(mode);
}

if (failed.length > 0) console.error(`\nModes en échec : ${failed.join(", ")}`);
process.exit(failed.length > 0 ? 1 : 0);
