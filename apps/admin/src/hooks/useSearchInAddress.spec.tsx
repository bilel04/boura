import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSearchInAddress } from "./useSearchInAddress";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function setup(address = "") {
  const write = vi.fn();
  const view = renderHook(({ address }) => useSearchInAddress(address, write), { initialProps: { address } });
  const type = (value: string) => act(() => view.result.current.type(value));
  const wait = () => act(() => { vi.advanceTimersByTime(400); });
  return { write, view, type, wait };
}

describe("recherche gardée dans l’adresse", () => {
  it("ne perd pas les lettres tapées pendant que l’adresse se met à jour", () => {
    const { write, view, type, wait } = setup();
    type("ami");
    wait();
    expect(write).toHaveBeenLastCalledWith("ami");
    type("amir");
    view.rerender({ address: "ami" });
    expect(view.result.current.text).toBe("amir");
  });

  it("suit un changement venu d’ailleurs : retour ou lien du menu", () => {
    const { view, type, wait } = setup("rose");
    type("roses");
    wait();
    view.rerender({ address: "roses" });
    view.rerender({ address: "" });
    expect(view.result.current.text).toBe("");
  });

  it("écrit la saisie en attente dès un clic, et une seule fois", () => {
    const { write, type, wait } = setup();
    type("Amira");
    act(() => { document.body.click(); });
    expect(write).toHaveBeenCalledTimes(1);
    wait();
    expect(write).toHaveBeenCalledTimes(1);
  });

  it("n’écrit plus rien une fois l’écran quitté", () => {
    const { write, view, type, wait } = setup();
    type("Amira");
    view.unmount();
    wait();
    expect(write).not.toHaveBeenCalled();
  });
});
