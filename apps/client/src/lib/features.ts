// Online ordering is closed unless explicitly opened. This is the only place
// the flag is read: see docs/spec-mode-vitrine.md for every screen it drives.
export const ORDERING_ENABLED =
  process.env.NEXT_PUBLIC_ORDERING_ENABLED === "true";
