import { slotsService } from "@/services/slots";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SlotsView } from "./SlotsView";

vi.mock("@/components/shared/Header/Header", () => ({ Header: () => null }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/format", async (original) => ({ ...(await original<object>()), shopToday: () => "2027-01-04" }));

window.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const slot = { id: "s1", shop: "MIDOUN" as const, weekday: 1, startTime: "11:00", endTime: "13:00", capacity: 8, allowsDelivery: true, allowsPickup: true, isActive: true };
const day = { slotId: "s1", startTime: "11:00", endTime: "13:00", capacity: 8, taken: 5, exception: false, note: null };

let server = { ...day };
beforeEach(() => {
  server = { ...day };
  vi.spyOn(slotsService, "list").mockResolvedValue([slot]);
  vi.spyOn(slotsService, "calendar").mockImplementation(async () => [{ date: "2027-01-04", closed: false, slots: [server] }] as never);
  vi.spyOn(slotsService, "setDay").mockImplementation(async (_id, _date, dto) => {
    server = { ...day, capacity: dto.capacity ?? 8, exception: dto.capacity !== null };
    return {} as never;
  });
  vi.spyOn(slotsService, "update").mockResolvedValue(slot);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const open = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><SlotsView /></QueryClientProvider>,
);
const more = () => screen.findByRole("button", { name: "Plus de places, 11 h – 13 h" });

describe("créneaux : la portée de chaque geste", () => {
  it("annule un appui en revenant à la semaine type, sans toucher à la semaine", async () => {
    open();
    fireEvent.click(await more());
    fireEvent.click(await screen.findByRole("button", { name: "Annuler ce changement" }));
    await waitFor(() => expect(slotsService.setDay).toHaveBeenLastCalledWith("s1", "2027-01-04", { capacity: null, note: undefined }));
    expect(slotsService.update).not.toHaveBeenCalled();
  });

  it("garde à l’écran la valeur qui n’a pas été enregistrée", async () => {
    vi.spyOn(slotsService, "setDay").mockRejectedValue(new Error("Réseau"));
    open();
    fireEvent.click(await more());
    await screen.findByText("Non enregistré : 9 places demandées pour ce jour.");
    // Un passage par la semaine type ne l'efface pas
    fireEvent.click(screen.getByRole("button", { name: /Semaine type/ }));
    fireEvent.click(screen.getByRole("button", { name: /Un jour/ }));
    expect(await screen.findByRole("button", { name: "Réessayer" })).toBeTruthy();
  });

  it("n’envoie rien de la semaine type sans « Enregistrer pour tous les lundis »", async () => {
    open();
    await more();
    fireEvent.click(screen.getByRole("button", { name: /Semaine type/ }));
    fireEvent.click(await more());
    expect(screen.getByText("Non enregistré · avant : 8 bouquets")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Un jour/ }));
    expect(await screen.findByText("Non enregistré : tous les lundis à Midoun.")).toBeTruthy();
    expect(slotsService.update).not.toHaveBeenCalled();
    expect(slotsService.setDay).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Revenir à Midoun, lundi" }));
    fireEvent.click(await screen.findByRole("button", { name: "Enregistrer pour tous les lundis" }));
    await waitFor(() => expect(slotsService.update).toHaveBeenCalledWith("s1", { capacity: 9 }));
  });
});

describe("créneaux : un envoi raté ne s’oublie pas", () => {
  it("reste signalé après un changement de jour", async () => {
    vi.spyOn(slotsService, "setDay").mockRejectedValue(new Error("Réseau"));
    open();
    fireEvent.click(await more());
    await screen.findByText("Non enregistré : 9 places demandées pour ce jour.");
    fireEvent.click(screen.getByRole("button", { name: "Jour suivant" }));
    expect(await screen.findByRole("button", { name: /^Revenir au / })).toBeTruthy();
  });

  it("s’abandonne même quand la journée a été fermée entre-temps", async () => {
    let closed = false;
    vi.spyOn(slotsService, "calendar").mockImplementation(async () => [{ date: "2027-01-04", closed, slots: [server] }] as never);
    vi.spyOn(slotsService, "setDay").mockImplementation(async () => {
      closed = true;
      throw new Error("Réseau");
    });
    vi.spyOn(slotsService, "dayOrders").mockResolvedValue([]);
    open();
    fireEvent.click(await more());
    fireEvent.click(await screen.findByRole("button", { name: "Abandonner la saisie" }));
    expect(screen.queryByText(/^Non enregistré/)).toBeNull();
    // Plus rien n'attend : quitter la page ne demande rien
    expect(window.dispatchEvent(new Event("beforeunload", { cancelable: true }))).toBe(true);
  });
});

describe("créneaux : désactiver un créneau vaut aussi pour la date à part", () => {
  it("ne promet pas que la date garde sa valeur", async () => {
    server = { ...day, capacity: 12, exception: true };
    open();
    await more();
    fireEvent.click(screen.getByRole("button", { name: /Semaine type/ }));
    fireEvent.click(await more());
    expect(await screen.findByText(/garde sa capacité : 12\./)).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox", { name: "Ouvert" }));
    expect(screen.getByText(/ne proposera plus ce créneau non plus/)).toBeTruthy();
    expect(screen.queryByText(/garde sa capacité/)).toBeNull();
  });
});
