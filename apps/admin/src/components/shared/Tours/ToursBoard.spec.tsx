import { toursService } from "@/services/tours";
import type { TourOrder, Tours } from "@/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToursBoard } from "./ToursBoard";

vi.mock("@/components/shared/Header/Header", () => ({ Header: () => null }));
vi.mock("@/components/shared/Tours/LateDeliveries", () => ({ LateDeliveries: () => null }));
vi.mock("@/hooks/useWorkshopSignal", () => ({ useWorkshopSignal: () => undefined }));

window.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList;

const order = (id: string, amountDue: number, courierId?: string): TourOrder => ({
  id, orderNumber: `BR-1-${id}`, slotStart: "11:00", name: `Cliente ${id}`, zone: "Midoun", bouquets: 1, amountDue,
  isGift: false, status: "READY",
  delivery: courierId ? {
    id: `d-${id}`, courierId, courierName: courierId === "mehdi" ? "Mehdi" : "Karim", status: "ASSIGNED",
    stranded: false, position: 1, failureReason: null, failureNote: null, closedAt: null,
  } : null,
});
let orders: TourOrder[];
const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

beforeEach(() => {
  orders = [order("C94B", 62), order("E7A1", 28)];
  vi.spyOn(toursService, "days").mockResolvedValue([]);
  vi.spyOn(toursService, "day").mockImplementation(async (date, shop): Promise<Tours> => ({
    date, shop, orders, slots: [{ start: "11:00", end: "13:00" }],
    couriers: [{ id: "mehdi", name: "Mehdi", accessEndsOn: null, available: true },
      { id: "karim", name: "Karim", accessEndsOn: null, available: true }],
  }));
});
afterEach(() => { cleanup(); client.clear(); vi.restoreAllMocks(); });

describe("tournées : deux appareils sur la même tournée", () => {
  it("consulter un autre livreur ne demande rien à revoir quand il part", async () => {
    orders = [order("C94B", 62, "mehdi"), order("E7A1", 28, "karim")];
    render(<QueryClientProvider client={client}><ToursBoard /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole("button", { name: /^Karim/ }));
    orders = [order("C94B", 62, "mehdi"), order("E7A1", 28)];
    await client.refetchQueries();
    expect(await screen.findByRole("checkbox", { name: /E7A1/ })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("bloque l’enregistrement tant que chaque arrêt changé n’est pas revu", async () => {
    const save = vi.spyOn(toursService, "save").mockImplementation(async (dto) => toursService.day(dto.date, dto.shop));
    render(<QueryClientProvider client={client}><ToursBoard /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole("checkbox", { name: /C94B/ }));
    // Pendant ce temps, l'autre appareil
    orders = [order("C94B", 62, "karim"), order("E7A1", 28, "mehdi")];
    await client.refetchQueries();

    const box = await screen.findByRole("alert");
    expect(box.textContent).toContain("2 arrêts ont changé ailleurs");
    expect(box.textContent).toContain("Affectée à Karim sur un autre appareil");
    expect(box.textContent).toContain("+ 28,000 TND à collecter");
    expect(screen.queryByRole("button", { name: /^(Affecter|Enregistrer)/ })).toBeNull();

    fireEvent.click(within(box).getByRole("button", { name: "Compris" }));
    fireEvent.click(screen.getByRole("button", { name: "Retirer" }));
    expect(await screen.findByText(/Changements revus/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer la tournée" }));
    await vi.waitFor(() => expect(save.mock.calls[0]?.[0]).toMatchObject({ orderIds: [], previous: ["E7A1"] }));
  });
});
