import type { NextConfig } from "next";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseEnv } from "node:util";
import { isComingSoon } from "./src/lib/features";

// The monorepo keeps a single .env at its root, shared with the backend.
// This app takes the public variables, the two its server needs to call the
// API, and the Supabase address for the photos. Nothing but NEXT_PUBLIC_* is ever inlined into the browser bundle.
// Variables already set (hosting dashboard, test runner) are left alone.
const ROOT_ENV = join(process.cwd(), "../../.env");
const SHARED_PREFIXES = ["NEXT_PUBLIC_", "API_URL", "INTERNAL_API_SECRET", "SUPABASE_URL", "COMING_SOON_ENABLED"];

if (existsSync(ROOT_ENV)) {
  for (const [key, value] of Object.entries(parseEnv(readFileSync(ROOT_ENV, "utf8")))) {
    if (SHARED_PREFIXES.some((prefix) => key.startsWith(prefix))) {
      process.env[key] ??= value;
    }
  }
}

// Les photos viennent du projet Supabase de l'API, dont l'adresse est lue à la compilation
const supabaseUrl = process.env.SUPABASE_URL;
if (!supabaseUrl && process.env.NETLIFY) {
  throw new Error("SUPABASE_URL manque : aucune photo ne s'afficherait");
}
const storage = supabaseUrl ? new URL(supabaseUrl) : undefined;
const storagePattern = storage && {
  protocol: storage.protocol === "http:" ? ("http" as const) : ("https" as const),
  hostname: storage.hostname,
  port: storage.port,
};

// Vu à la compilation : public/ n'est pas forcément lisible par la fonction qui rend la page
const hasPublicFile = (path: string) => String(existsSync(join(process.cwd(), "public", path)));

// Les adresses de pages : ni les fichiers de Next.js, ni ceux qui portent une extension
// de fichier statique. Un script ou une image absents gardent ainsi leur 404.
const PAGE_PATHS = "/:path((?!_next/|.*\\.(?:ico|svg|png|jpg|webp|js|css|map|woff2|txt|xml|webmanifest)$).+)";

const nextConfig: NextConfig = {
  // The e2e suite builds into its own directory, next to a running `pnpm dev`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Le paquet partagé avec l'admin est livré en TypeScript
  transpilePackages: ["@boura/storefront"],
  // Métadonnées toujours dans <head>, sans JavaScript et pour tous les robots
  htmlLimitedBots: /.*/,
  env: {
    HAS_BOUTIQUE_PHOTO: hasPublicFile("images/ouverture/boutique.webp"),
    HAS_MARINA_PHOTO: hasPublicFile("images/ouverture/marina.webp"),
  },
  // Page de pré-lancement : seuls les fichiers *.prelaunch.* sont compilés, la boutique
  // est absente du site. Toute autre adresse affiche la page par une réécriture, jamais
  // une redirection, que le navigateur garderait après l'ouverture.
  ...(isComingSoon() && {
    pageExtensions: ["prelaunch.tsx", "prelaunch.ts"],
    // Next.js répond sinon par une redirection permanente à /panier/
    skipTrailingSlashRedirect: true,
    async rewrites() {
      return [{ source: PAGE_PATHS, destination: "/" }];
    },
  }),
  async headers() {
    return [
      // La même page sous toutes les adresses : seul l'accueil est à indexer
      ...(isComingSoon()
        ? [
            {
              source: PAGE_PATHS,
              headers: [{ key: "X-Robots-Tag", value: "noindex" }],
            },
          ]
        : []),
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Aucune session à protéger ici, et un nonce interdirait les pages préparées à l'avance
          { key: "Content-Security-Policy", value: "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'" },
        ],
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "via.placeholder.com",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
      ...(storagePattern ? [storagePattern] : []),
    ],
  },
};

export default nextConfig;
