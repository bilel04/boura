import type { NextConfig } from "next";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseEnv } from "node:util";

// The monorepo keeps a single .env at its root, shared with the backend.
// This app takes the public variables, the two its server needs to call the
// API, and the Supabase address for the photos. Nothing but NEXT_PUBLIC_* is ever inlined into the browser bundle.
// Variables already set (hosting dashboard, test runner) are left alone.
const ROOT_ENV = join(process.cwd(), "../../.env");
const SHARED_PREFIXES = ["NEXT_PUBLIC_", "API_URL", "INTERNAL_API_SECRET", "SUPABASE_URL"];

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

const nextConfig: NextConfig = {
  // The e2e suite builds into its own directory, next to a running `pnpm dev`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Métadonnées toujours dans <head>, sans JavaScript et pour tous les robots
  htmlLimitedBots: /.*/,
  async headers() {
    return [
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
