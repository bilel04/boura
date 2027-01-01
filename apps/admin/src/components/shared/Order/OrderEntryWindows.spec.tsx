import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OrderEntryWindows } from "./OrderEntryWindows";
import {
  clearPendingEntry, openEntry, resetEntries, setPendingEntry, usePendingEntry, type PendingEntry,
} from "@/lib/pending-entry";

const route = { path: "/orders" };
const windows: Record<string, boolean> = {};
vi.mock("next/navigation", () => ({ usePathname: () => route.path }));
vi.mock("./CreateWalkInOrderModal", () => ({
  CreateWalkInOrderModal: ({ open }: { open: boolean }) => { windows.sale = open; return null; },
}));
vi.mock("./CreateDraftOrderModal", () => ({
  CreateDraftOrderModal: ({ open }: { open: boolean }) => { windows.reservation = open; return null; },
}));

const entry = (kind: PendingEntry["kind"]): PendingEntry => ({
  kind, clientRequestId: kind, sentAt: 1, name: "Sami", phone: "98765432", total: null, deposit: false,
});
const seen = vi.fn<(sale?: string, reservation?: string) => void>();
const current = () => seen.mock.lastCall;
function Probe() {
  seen(usePendingEntry("sale")?.clientRequestId, usePendingEntry("reservation")?.clientRequestId);
  return null;
}
const reloadWarned = () => {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};

describe("saisies restées sans réponse", () => {
  afterEach(() => { cleanup(); resetEntries(); route.path = "/orders"; });

  it("garde chaque sorte à part : écarter la réservation ne touche pas à la vente", () => {
    render(<Probe />);
    act(() => { setPendingEntry(entry("sale")); setPendingEntry(entry("reservation")); });
    act(() => clearPendingEntry("reservation"));
    expect(current()).toEqual(["sale", undefined]);
  });

  it("survit au changement d’écran et prévient avant de fermer l’onglet", () => {
    const view = render(<><OrderEntryWindows /><Probe /></>);
    act(() => { openEntry("sale"); setPendingEntry(entry("sale")); });
    expect(windows.sale).toBe(true);
    expect(reloadWarned()).toBe(true);
    route.path = "/bouquets";
    act(() => view.rerender(<><OrderEntryWindows /><Probe /></>));
    expect(windows.sale).toBe(false);
    expect(current()?.[0]).toBe("sale");
    act(() => setPendingEntry({ ...entry("sale"), saved: true }));
    expect(reloadWarned()).toBe(false);
  });
});
