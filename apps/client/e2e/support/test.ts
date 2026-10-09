import { test as base, expect } from "@playwright/test";
import { dismissCookieBanner, mockApi, type MockApi } from "./api";

/**
 * Every test gets the API mocked and the cookie banner dismissed, and fails if
 * the page throws, or calls an endpoint the mock does not know.
 */
export const test = base.extend<{ api: MockApi }>({
  api: [async ({ page }, use) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    const api = await mockApi(page);
    await dismissCookieBanner(page);

    await use(api);

    expect(pageErrors, "uncaught errors in the page").toEqual([]);
    expect(api.unhandled, "API calls the mock does not cover").toEqual([]);
  }, { auto: true }],
});

export { expect };
