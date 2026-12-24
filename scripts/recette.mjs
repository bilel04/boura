// Contrôles de mise en ligne qui ne modifient rien (voir docs/mise-en-ligne.md).
//
//   node scripts/recette.mjs <API> <SITE> <ADMIN> [--ouvert]
//   --ouvert : après la bascule, la commande doit être acceptée et non plus refusée
//   node scripts/recette.mjs https://api.boura.tn/api https://boura.tn https://admin.boura.tn

const open = process.argv.includes("--ouvert");
const [api, site, admin] = process.argv.slice(2).filter((arg) => arg !== "--ouvert").map((url) => url?.replace(/\/+$/, ""));
if (!api || !site || !admin) {
  console.error("Usage : node scripts/recette.mjs <API> <SITE> <ADMIN>");
  process.exit(2);
}

let failures = 0;
const call = (url, options) =>
  fetch(url, { redirect: "manual", signal: AbortSignal.timeout(20_000), ...options });

async function check(label, run) {
  try {
    const problem = await run();
    if (problem) throw new Error(problem);
    console.log(`  OK     ${label}`);
  } catch (error) {
    failures += 1;
    console.log(`  ÉCHEC  ${label} : ${error.message}`);
  }
}

const expectStatus = (response, ...wanted) =>
  wanted.includes(response.status) ? undefined : `statut ${response.status}, attendu ${wanted.join(" ou ")}`;

function expectHeaders(response, directives) {
  const wanted = [
    ["strict-transport-security", "max-age"],
    ["x-content-type-options", "nosniff"],
    ["referrer-policy", "strict-origin-when-cross-origin"],
    ...directives.map((directive) => ["content-security-policy", directive]),
  ];
  const missing = wanted.filter(([name, value]) => !response.headers.get(name)?.includes(value));
  return missing.length ? `en-têtes absents : ${missing.map(([name, value]) => `${name} (${value})`).join(", ")}` : undefined;
}

console.log("API");
await check("santé et base de données", async () => expectStatus(await call(`${api}/health`), 200));

// Corps vide : si la protection manquait, la validation refuserait quand même l'écriture
const anyId = "00000000-0000-0000-0000-000000000000";
for (const [method, path] of [
  ["POST", "/delivery-zones"],
  ["PUT", `/delivery-zones/${anyId}`],
  ["DELETE", `/delivery-zones/${anyId}`],
  ["GET", "/admin/orders"],
]) {
  await check(`${method} ${path.replace(anyId, ":id")} refusé sans session`, async () =>
    expectStatus(
      await call(`${api}${path}`, {
        method,
        headers: { "content-type": "application/json" },
        body: method === "GET" ? undefined : "{}",
      }),
      401,
    ),
  );
}

// Corps vide : ouverte, l'API répond 400 et n'écrit rien
await check(open ? "commande en ligne ouverte" : "commande en ligne fermée", async () =>
  expectStatus(
    await call(`${api}/orders`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }),
    open ? 400 : 503,
  ),
);

let bouquet;
await check("catalogue public sans quantité en stock", async () => {
  const response = await call(`${api}/bouquets?page=1&limit=500`);
  const problem = expectStatus(response, 200);
  if (problem) return problem;
  const body = await response.text();
  bouquet = JSON.parse(body).data[0];
  return body.includes("stockQuantity") ? "stockQuantity est exposé" : undefined;
});

console.log("Site");
await check("en-têtes de sécurité", async () =>
  expectHeaders(await call(`${site}/`), ["object-src 'none'", "form-action 'self'", "frame-ancestors 'none'"]),
);
await check("bouquet inconnu en 404", async () =>
  expectStatus(await call(`${site}/bouquets/recette-bouquet-inconnu`), 404),
);
if (!bouquet) {
  failures += 1;
  console.log("  ÉCHEC  aucun bouquet en vente : saisir le catalogue puis relancer");
} else {
  const path = `/bouquets/${bouquet.slug ?? bouquet.id}`;
  await check(`fiche ${path} rendue par le serveur`, async () => {
    const response = await call(`${site}${path}`);
    const problem = expectStatus(response, 200);
    if (problem) return problem;
    const html = await response.text();
    if (!html.includes("<h1")) return "aucun titre dans le HTML";
    return html.includes('"@type":"Product"') ? undefined : "données structurées Product absentes";
  });
  // Un hôte d'images absent de la configuration du site casse toutes les photos
  const photo = bouquet.images?.main;
  if (photo?.startsWith("http")) {
    await check("photo servie par le site", async () =>
      expectStatus(await call(`${site}/_next/image?url=${encodeURIComponent(photo)}&w=640&q=75`), 200),
    );
  } else {
    console.log("  À VOIR fiche sans photo hébergée : l'hôte des images n'est pas contrôlé");
  }
  const sitemap = await call(`${site}/sitemap.xml`).then((response) => response.text(), () => "");
  if (!sitemap.includes(path)) {
    console.log("  À VOIR plan du site sans cette fiche (il se régénère toutes les heures)");
  }
}

console.log("Admin");
await check("en-têtes de sécurité", async () =>
  expectHeaders(await call(`${admin}/login`), ["'nonce-", "'strict-dynamic'", "frame-ancestors 'none'"]),
);
// La session est un cookie : l'API ne doit l'accepter que de l'admin
const adminOrigin = new URL(admin).origin;
await check("API ouverte à l'admin, cookie compris", async () => {
  const response = await call(`${api}/auth/me`, {
    method: "OPTIONS",
    headers: { origin: adminOrigin, "access-control-request-method": "GET" },
  });
  const allowed = response.headers.get("access-control-allow-origin");
  if (allowed !== adminOrigin) return `origine autorisée : ${allowed ?? "aucune"} (voir FRONTEND_ADMIN_URL)`;
  return response.headers.get("access-control-allow-credentials") === "true" ? undefined : "cookies refusés";
});
// Cookie factice : l'origine est refusée avant même de le lire
await check("cookie refusé depuis le site", async () =>
  expectStatus(
    await call(`${api}/auth/me`, { headers: { origin: new URL(site).origin, cookie: "__Host-boura_session=recette" } }),
    403,
  ),
);
// SameSite : le navigateur n'envoie le cookie que si les deux partagent leur domaine
const domain = (url) => new URL(url).hostname.split(".").slice(-2).join(".");
await check("admin et API sur le même domaine", async () =>
  domain(api) === domain(admin) ? undefined : `${domain(admin)} et ${domain(api)} : la connexion échouerait`,
);

console.log(failures ? `\n${failures} contrôle(s) en échec` : "\nTous les contrôles passent");
process.exit(failures ? 1 : 0);
