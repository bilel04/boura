import { afterEach, describe, expect, it, vi } from "vitest";
import { protectBack, releaseBack } from "./history-guard";

const popped = () =>
  new Promise<void>((done) =>
    window.addEventListener("popstate", () => setTimeout(done), { once: true }),
  );

afterEach(() => releaseBack());

describe("retour du navigateur", () => {
  it("demande sans quitter la page, et recommence au retour suivant", async () => {
    window.history.pushState({}, "", "/bouquets");
    const ask = vi.fn();
    protectBack(ask);

    for (const times of [1, 2]) {
      const done = popped();
      window.history.back();
      await done;
      expect(ask).toHaveBeenCalledTimes(times);
      expect(window.location.pathname).toBe("/bouquets");
    }
  });

  it("retire son entrée : un seul « Retour » suffit ensuite", async () => {
    window.history.pushState({}, "", "/categories");
    window.history.pushState({}, "", "/bouquets");
    const ask = vi.fn();
    protectBack(ask);
    await releaseBack();

    const done = popped();
    window.history.back();
    await done;
    expect(window.location.pathname).toBe("/categories");
    expect(ask).not.toHaveBeenCalled();
  });

  it("ne recule pas si une navigation est passée par-dessus", async () => {
    protectBack(vi.fn());
    window.history.pushState({}, "", "/orders");
    await releaseBack();
    expect(window.location.pathname).toBe("/orders");
  });
});
