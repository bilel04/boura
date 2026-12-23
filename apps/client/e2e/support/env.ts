// The browser's calls are answered by the mock in ./api.ts, and a call the mock
// does not know fails the test. The Next.js server's calls go to ./server.ts.
export const MOCK_API_URL = "http://localhost:3999/api";

// E2E_ORDERING=closed runs the suite against the showcase build.
export const ORDERING_OPEN = process.env.E2E_ORDERING !== "closed";
