import type { NextConfig } from "next";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseEnv } from "node:util";

// The monorepo keeps a single .env at its root, shared with the backend.
// This app takes the public variables, plus the two its server needs to call the
// API. Nothing but NEXT_PUBLIC_* is ever inlined into the browser bundle.
// Variables already set (hosting dashboard, test runner) are left alone.
const ROOT_ENV = join(process.cwd(), "../../.env");
const SHARED_PREFIXES = ["NEXT_PUBLIC_", "API_URL", "INTERNAL_API_SECRET"];

if (existsSync(ROOT_ENV)) {
  for (const [key, value] of Object.entries(parseEnv(readFileSync(ROOT_ENV, "utf8")))) {
    if (SHARED_PREFIXES.some((prefix) => key.startsWith(prefix))) {
      process.env[key] ??= value;
    }
  }
}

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
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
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
      {
        protocol: "https",
        hostname: "oimhvxwdydxqwbmqavob.supabase.co",
      },
    ],
  },
};

export default nextConfig;
