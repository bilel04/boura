// The browser's calls are answered by the mock in ./api.ts, and a call the mock
// does not know fails the test. The Next.js server's calls go to ./server.ts.
export const MOCK_API_URL = "http://localhost:3999/api";

// E2E_ORDERING=closed runs the suite against the showcase build.
export const ORDERING_OPEN = process.env.E2E_ORDERING !== "closed";

// E2E_COMING_SOON=true runs coming-soon.spec.ts against the pre-launch build.
export const COMING_SOON = process.env.E2E_COMING_SOON === "true";
// E2E_OPENING=true : la seconde boutique est proposée, pour opening.spec.ts.
export const OPENING = process.env.E2E_OPENING === "true";

// E2E_API_DOWN=true : le serveur Next.js n'obtient pas les coordonnées (opening-api-down.spec.ts).
export const API_DOWN = process.env.E2E_API_DOWN === "true";

export const ADMIN_PHONE = "+216 55 111 222";
