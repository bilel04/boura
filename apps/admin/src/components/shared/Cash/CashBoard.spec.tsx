import { ApiError } from "@/lib/api/axios";
import { handoversService } from "@/services/tours";
import type { CourierCash } from "@/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CashBoard } from "./CashBoard";

vi.mock("@/components/shared/Header/Header", () => ({ Header: () => null }));
vi.mock("@/queries/orders", () => ({
  dashboardKeys: { all: ["dashboard"] }, orderKeys: { all: ["orders"] },
  useDailyPayments: () => ({ data: undefined, isError: false, refetch: vi.fn() }),
}));

window.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const payment = (id: string, amount: number) =>
  ({ id, orderId: `o-${id}`, orderNumber: `BR-1-${id}`, amount, paidAt: "2027-01-04T10:00:00Z" });
const mehdi = (...amounts: [string, number][]): CourierCash => ({
  courierId: "mehdi", courierName: "Mehdi", total: amounts.reduce((sum, [, value]) => sum + value, 0),
  payments: amounts.map(([id, value]) => payment(id, value)),
});

let pending: CourierCash[];
const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
beforeEach(() => {
  pending = [mehdi(["90FA", 25], ["3C77", 75])];
  vi.spyOn(handoversService, "pending").mockImplementation(async () => pending);
});
afterEach(() => { cleanup(); client.clear(); vi.restoreAllMocks(); });

const open = async () => {
  render(<QueryClientProvider client={client}><CashBoard /></QueryClientProvider>);
  return screen.findByRole("article", { name: "Espèces de Mehdi" });
};
const type = (value: string) => fireEvent.change(screen.getByLabelText("Montant compté (TND)"), { target: { value } });
const confirmIt = () => fireEvent.click(screen.getByRole("button", { name: "Confirmer la réception des espèces" }));

describe("caisse : attendu, compté, écart", () => {
  it.each([
    ["99,50", "Manque", "− 0,500 TND", "Il manque 0,500 TND par rapport à l’attendu."],
    ["100,50", "Excédent", "+ 0,500 TND", "Il y a 0,500 TND de plus que l’attendu."],
  ])("saisi %s : le mot et le signe, sans la couleur", async (value, word, gap, sentence) => {
    const card = await open();
    type(value);
    const comparison = card.querySelector('dl[aria-label="Comparaison"]')!;
    expect(comparison.textContent).toContain(word);
    expect(comparison.textContent).toContain(gap);
    expect(within(card).getByText(sentence)).toBeTruthy();
  });

  it("refuse une troisième décimale et propose les deux voisins", async () => {
    await open();
    type("99,505");
    expect(screen.getByText("99,505 n'est pas possible : deux décimales au plus. Choisissez 99,50 ou 99,51.")).toBeTruthy();
  });

  it("vide le champ et fait recompter quand le total change", async () => {
    await open();
    type("99,50");
    pending = [mehdi(["90FA", 25], ["3C77", 75], ["A1D8", 48.5])];
    await client.refetchQueries();
    expect(await screen.findByText("Le total a changé : recomptez")).toBeTruthy();
    expect(screen.getByText(/passé de 100,000 TND à 148,500 TND\. Vous aviez compté 99,500 TND\./)).toBeTruthy();
    expect((screen.getByLabelText("Montant compté (TND)") as HTMLInputElement).value).toBe("");
    expect(screen.getByText("· nouveau")).toBeTruthy();
  });

  it("ne rouvre pas la confirmation pendant qu’on recompte", async () => {
    await open();
    type("100");
    confirmIt();
    await screen.findByRole("dialog");
    pending = [mehdi(["90FA", 25], ["3C77", 75], ["A1D8", 48.5])];
    await client.refetchQueries();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    type("1");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("sans réponse : renvoie la même demande, et la carte reste même si la liste a changé", async () => {
    const create = vi.spyOn(handoversService, "create")
      .mockRejectedValueOnce(new ApiError(0, ["Erreur de connexion au serveur"], "Network Error"))
      .mockResolvedValue({} as never);
    await open();
    type("100");
    confirmIt();
    fireEvent.click(await screen.findByRole("button", { name: "Confirmer" }));
    expect(await screen.findByText("La réponse n’est pas arrivée")).toBeTruthy();
    // La réception était passée : la liste est désormais vide
    pending = [];
    await client.refetchQueries();
    fireEvent.click(screen.getByRole("button", { name: "Renvoyer" }));
    await waitFor(() => expect(screen.getByText("100,000 TND reçus. Le compte est juste.")).toBeTruthy());
    expect(create).toHaveBeenCalledTimes(2);
    expect(create.mock.calls[1][0]).toEqual(create.mock.calls[0][0]);
  });
});
