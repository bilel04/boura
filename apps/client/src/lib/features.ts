// Online ordering is closed unless explicitly opened. This is the only place
// the flag is read: see docs/spec-mode-vitrine.md for every screen it drives.
export const ORDERING_ENABLED =
  process.env.NEXT_PUBLIC_ORDERING_ENABLED === "true";

// Pre-launch page in place of the whole public site, independent of ordering.
// Server only, read at build time. A function, because next.config.ts loads
// the root .env after its imports.
export const isComingSoon = () => process.env.COMING_SOON_ENABLED === "true";
