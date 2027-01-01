import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PendingEntryCard } from "./PendingEntryCard";
import { ordersService } from "@/services/orders";
import type { Order } from "@/types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/services/orders", () => ({ ordersService: { getOrders: vi.fn() } }));

const entry = {
  kind: "sale" as const, clientRequestId: "11111111-1111-4111-8111-111111111111",
  sentAt: Date.now() - 1000, name: "Sami Gharbi", phone: "98765432", total: 65, deposit: false,
};
const answer = (data: Partial<Order>[]) =>
  vi.mocked(ordersService.getOrders).mockResolvedValue({ data, total: data.length } as never);
const show = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PendingEntryCard entry={entry} />
    </QueryClientProvider>,
  );

describe("vente à retrouver", () => {
  beforeEach(() => {
    vi.mocked(ordersService.getOrders).mockReset();
  });
  afterEach(cleanup);

  it("ne l’affirme enregistrée que pour la commande qui porte le même identifiant", async () => {
    answer([{ id: "a", orderNumber: "BOU-1", clientRequestId: entry.clientRequestId }]);
    show();
    expect(await screen.findByText(/bien enregistrée, une seule fois/)).toBeTruthy();
    expect(ordersService.getOrders).toHaveBeenCalledWith({ clientRequestId: entry.clientRequestId, limit: 1 });
  });

  it("propose de reprendre la saisie quand l’API ne connaît pas l’envoi", async () => {
    answer([]);
    show();
    expect(await screen.findByRole("button", { name: "Reprendre la saisie" })).toBeTruthy();
  });

  it("ne conclut pas quand la réponse porte une autre commande", async () => {
    answer([{ id: "b", orderNumber: "BOU-2", clientRequestId: "autre" }]);
    show();
    expect(await screen.findByText(/Impossible de conclure/)).toBeTruthy();
    expect(screen.queryByText(/bien enregistrée/)).toBeNull();
  });

  it("ne conclut pas quand la vérification échoue", async () => {
    vi.mocked(ordersService.getOrders).mockImplementation(async () => {
      throw new Error("coupé");
    });
    show();
    expect(await screen.findByText(/Impossible de conclure/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Reprendre la saisie" })).toBeNull();
  });
});
