import { afterEach, describe, expect, it, vi } from "vitest";
import { holdBack, protectBack, releaseBack } from "./history-guard";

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

describe("un niveau au-dessus de la saisie", () => {
  const back = async () => {
    const done = popped();
    window.history.back();
    await done;
  };

  it("« Retour » ferme l'aperçu seul, puis la saisie reste protégée", async () => {
    window.history.pushState({}, "", "/bouquets");
    const ask = vi.fn();
    const close = vi.fn();
    protectBack(ask);
    holdBack(close);

    await back();
    expect(close).toHaveBeenCalledTimes(1);
    expect(ask).not.toHaveBeenCalled();

    await back();
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it("fermé par son bouton, il ne laisse aucune entrée", async () => {
    window.history.pushState({}, "", "/categories");
    window.history.pushState({}, "", "/bouquets");
    const close = vi.fn();
    const release = holdBack(close);
    const done = popped();
    release();
    await done;

    await back();
    expect(window.location.pathname).toBe("/categories");
    expect(close).not.toHaveBeenCalled();
  });
});

describe("saisie fermée pendant que le niveau est ouvert", () => {
  it("les deux entrées sont retirées, dans l'ordre", async () => {
    window.history.pushState({}, "", "/categories");
    window.history.pushState({}, "", "/bouquets");
    protectBack(vi.fn());
    const release = holdBack(vi.fn());
    const released = releaseBack();
    release();
    await released;

    const done = popped();
    window.history.back();
    await done;
    expect(window.location.pathname).toBe("/categories");
  });
});
