import type { NextConfig } from "next";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseEnv } from "node:util";

// The monorepo keeps a single .env at its root, shared with the backend.
// This app takes its own variables only, not the backend's secrets.
// Variables already set (hosting dashboard, test runner) are left alone.
const ROOT_ENV = join(process.cwd(), "../../.env");
const SHARED_PREFIXES = ["NEXT_PUBLIC_", "SUPABASE_URL"];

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
  // Le paquet partagé avec le site est livré en TypeScript
  transpilePackages: ["@boura/storefront"],
  env: {
    // Lue par proxy.ts pour la politique de sécurité, comme pour les photos ci-dessous
    SUPABASE_URL: process.env.SUPABASE_URL ?? "",
  },
  // Essais depuis un téléphone : box de la maison, ou partage de connexion (172.20.10.x)
  allowedDevOrigins: ['192.168.1.20', '172.20.10.*'],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Les pages reçoivent de proxy.ts une politique plus stricte, qui remplace celle-ci
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        ],
      },
      // La dernière règle l'emporte : l'aperçu s'affiche dans un cadre de l'admin
      {
        source: "/preview",
        headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'self'" }],
      },
    ];
  },
  images: {
    remotePatterns: [
      { protocol: "http", hostname: "localhost" },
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

module.exports = nextConfig;
