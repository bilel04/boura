import { ApiError } from "@/lib/api/axios";
import { shopPhonesService } from "@/services/shop-phones";
import { courierService } from "@/services/tours";
import type { CourierStop } from "@/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CourierTour } from "./CourierTour";

vi.mock("@/components/shared/Header/Header", () => ({ Header: () => null }));
vi.mock("@/hooks/useWorkshopSignal", () => ({ useWorkshopSignal: () => undefined }));
vi.mock("@/lib/session", () => ({ useCurrentUser: () => ({ data: { id: "mehdi" } }) }));

window.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const stop = (id: string, number: string, amountDue: number): CourierStop => ({
  id, orderNumber: `BR-1-${number}`, status: "OUT", date: "2027-01-04", slotStart: "11:00", slotEnd: "13:00",
  shop: "MIDOUN", cancelled: false, ready: true, blocked: null, name: `Cliente ${number}`, bouquets: 1, amountDue,
  address: "12 rue du Marché", zone: "Midoun", landmark: null, phone: "+21622123456",
  deliveredTo: null, collected: 0, failureReason: null, closedAt: null,
});

let stops: CourierStop[];
let online = true;
const network = (next: boolean) => act(async () => {
  online = next;
  window.dispatchEvent(new Event(next ? "online" : "offline"));
});

beforeEach(() => {
  online = true;
  window.localStorage.clear();
  vi.spyOn(window.navigator, "onLine", "get").mockImplementation(() => online);
  stops = [stop("d1", "7F3C", 45), stop("d2", "A1D8", 38.5)];
  vi.spyOn(courierService, "tour").mockImplementation(async () => ({ date: "2027-01-04", cashHeld: 0, stops }));
  vi.spyOn(shopPhonesService, "get").mockResolvedValue({ MIDOUN: "+216 27 000 000", HOUMT_SOUK: "+216 27 111 111" });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

async function hand(name: string) {
  fireEvent.click(screen.getByRole("button", { name: "Remis à…" }));
  const sheet = await screen.findByRole("dialog");
  fireEvent.change(within(sheet).getByLabelText("Remis à"), { target: { value: name } });
  fireEvent.click(within(sheet).getByRole("checkbox"));
  fireEvent.click(within(sheet).getByRole("button", { name: "Confirmer la remise" }));
}

describe("ma tournée : deux remises hors ligne, une refusée au retour", () => {
  it("dit l’état de chaque arrêt, puis quoi faire de l’arrêt refusé", async () => {
    let up = false;
    vi.spyOn(courierService, "send").mockImplementation(async (id, _kind, body) => {
      if (!up) throw new ApiError(0, ["Erreur de connexion au serveur"], "Network Error");
      if (id === "d2") {
        stops = [stops[0], { ...stops[1], amountDue: 48.5 }];
        throw new ApiError(409, ["Le montant à encaisser a changé"], "Conflict");
      }
      const sent = body as { deliveredTo: string; collected: number };
      stops = [{ ...stops[0], status: "DELIVERED", amountDue: 0, ...sent }, stops[1]];
      return stops[0];
    });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><CourierTour /></QueryClientProvider>,
    );
    await screen.findByRole("article", { name: "Arrêt 7F3C" });
    await network(false);
    await hand("Inès");
    await hand("Yasmine");
    expect(screen.getByText("2 actions gardées sur ce téléphone")).toBeTruthy();
    expect(screen.getAllByText("En attente d’envoi")).toHaveLength(2);
    expect(screen.queryByText("Enregistrée")).toBeNull();
    expect(screen.getByText("dont 83,500 TND en attente d’envoi")).toBeTruthy();

    up = true;
    await network(true);
    expect(await screen.findByText("1 remise enregistrée, 1 refusée.")).toBeTruthy();
    const card = await screen.findByRole("alert");
    await waitFor(() => expect(card.textContent).toContain("passé de 38,500 TND à 48,500 TND"));
    expect(card.textContent).toContain("Demandez 10,000 TND de plus à Cliente A1D8");
    expect(within(card).getByRole("link", { name: "Appeler la boutique" }).getAttribute("href")).toBe("tel:+21627000000");
    expect(within(card).queryByRole("button", { name: "J’ai vu" })).toBeNull();
    expect(screen.getByText("38,500 TND gardés à part, pas encore comptés")).toBeTruthy();
    expect(screen.getAllByText("Refusée, à refaire").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "Refaire la remise" }));
    const sheet = await screen.findByRole("dialog");
    expect(sheet.textContent).toContain("Vous aviez reçu 38,500 TND. Il reste 10,000 TND à demander.");
    // La somme n'est pas cochée d'avance
    expect((within(sheet).getByRole("checkbox") as HTMLInputElement).checked).toBe(false);
  });

  it("un refus est une réponse : plus « Hors ligne », et « J’ai vu » attend la relecture", async () => {
    let up = false;
    vi.spyOn(courierService, "send").mockImplementation(async () => {
      if (!up) throw new ApiError(0, ["Erreur de connexion au serveur"], "Network Error");
      throw new ApiError(409, ["Refus de l’API"], "Conflict");
    });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><CourierTour /></QueryClientProvider>,
    );
    await screen.findByRole("article", { name: "Arrêt 7F3C" });
    await hand("Inès");
    await waitFor(() => expect(screen.getByText("Hors ligne")).toBeTruthy());
    // La tournée ne se relit plus après le refus
    vi.mocked(courierService.tour).mockRejectedValue(new ApiError(500, ["Erreur"], "Error"));
    up = true;
    await new Promise((resolve) => setTimeout(resolve, 5));
    await act(async () => { window.dispatchEvent(new Event("online")); });
    const card = (await screen.findByText(/Remise refusée/)).closest<HTMLElement>('[role="alert"]')!;
    expect(screen.queryByText("Hors ligne")).toBeNull();
    expect(within(card).queryByRole("button", { name: "J’ai vu" })).toBeNull();
  });

  it("une autre remise acceptée ne vaut pas une relecture de l’arrêt refusé", async () => {
    let up = false;
    vi.spyOn(courierService, "send").mockImplementation(async (id) => {
      if (!up) throw new ApiError(0, ["Erreur de connexion au serveur"], "Network Error");
      if (id === "d1") throw new ApiError(409, ["Refus de l’API"], "Conflict");
      return { ...stops[1], status: "DELIVERED" as const, amountDue: 0, collected: 38.5 };
    });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><CourierTour /></QueryClientProvider>,
    );
    await screen.findByRole("article", { name: "Arrêt 7F3C" });
    await network(false);
    await hand("Inès");
    await hand("Yasmine");
    vi.mocked(courierService.tour).mockRejectedValue(new ApiError(500, ["Erreur"], "Error"));
    await new Promise((resolve) => setTimeout(resolve, 5));
    up = true;
    await network(true);
    expect(await screen.findByText("1 remise enregistrée, 1 refusée.")).toBeTruthy();
    expect(screen.getByText(/Gardez les 45,000 TND à part/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "J’ai vu" })).toBeNull();
  });
});
