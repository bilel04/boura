import { shopInfoService } from "@/services/shop-info";
import { zonesService } from "@/services/slots";
import type { DeliveryZone } from "@/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ZonesView } from "./ZonesView";

vi.mock("@/components/shared/Header/Header", () => ({ Header: () => null }));

window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as never;
window.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const zone = (id: string, name: string, price: number, shop: DeliveryZone["shop"]) =>
  ({ id, name, price, shop, isActive: true }) as DeliveryZone;
const update = vi.spyOn(zonesService, "update");

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(zonesService, "list").mockResolvedValue([
    zone("1", "Aghir", 7.5, "MIDOUN"),
    zone("2", "Centre", 0, "MIDOUN"),
    zone("3", "Ajim", 12, "HOUMT_SOUK"),
  ]);
  vi.spyOn(shopInfoService, "get").mockResolvedValue({ houmtSoukActive: "false" } as never);
  update.mockResolvedValue({} as never);
});
afterEach(cleanup);

async function open(name: string) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ZonesView />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: `Modifier · ${name}` }));
  return within(screen.getByRole("dialog"));
}

const type = (form: ReturnType<typeof within>, value: string) =>
  fireEvent.change(form.getByRole("textbox", { name: "Frais (TND)" }), { target: { value } });
const save = (form: ReturnType<typeof within>) =>
  fireEvent.click(form.getByRole("button", { name: "Enregistrer" }));
const preview = (form: ReturnType<typeof within>) =>
  form.getByRole("region", { name: "Sur la page Livraison du site" }).textContent;

describe("frais d'une zone", () => {
  it.each([
    ["0", 0, "0,000 TND"],
    ["7,50", 7.5, "7,500 TND"],
    ["7,5", 7.5, "7,500 TND"],
    ["7.50", 7.5, "7,500 TND"],
    ["7,500", 7.5, "7,500 TND"],
  ])("accepte « %s »", async (typed, price, shown) => {
    const form = await open("Aghir");
    type(form, typed);
    expect(preview(form)).toContain(shown);
    save(form);
    await waitFor(() => expect(update).toHaveBeenCalledWith("1", expect.objectContaining({ price })));
  });

  it("s'ouvre à deux décimales", async () => {
    const form = await open("Aghir");
    expect((form.getByRole("textbox", { name: "Frais (TND)" }) as HTMLInputElement).value).toBe("7,50");
  });

  it("refuse 7,501 dès la saisie et envoie le montant choisi", async () => {
    const form = await open("Aghir");
    type(form, "7,501");
    expect(form.getByRole("alert").textContent).toBe(
      "7,501 n'est pas possible : deux décimales au plus. Choisissez 7,50 ou 7,51.",
    );
    expect(preview(form)).toContain("…");
    save(form);
    expect(update).not.toHaveBeenCalled();
    fireEvent.click(form.getByRole("button", { name: "7,51" }));
    save(form);
    await waitFor(() => expect(update).toHaveBeenCalledWith("1", expect.objectContaining({ price: 7.51 })));
  });

  it.each([
    ["", "Indiquez les frais, 0 si gratuit."],
    ["sept", "Saisissez un montant, par exemple 7,50."],
  ])("refuse « %s » à l'enregistrement", async (typed, message) => {
    const form = await open("Aghir");
    type(form, typed);
    expect(form.queryByRole("alert")).toBeNull();
    save(form);
    expect(form.getByRole("alert").textContent).toBe(message);
    expect(update).not.toHaveBeenCalled();
  });

  it("dit pourquoi le client ne voit pas la zone", async () => {
    const form = await open("Ajim");
    await waitFor(() => expect(preview(form)).toContain("Masquée : la boutique de Houmt Souk est fermée au public."));
    fireEvent.click(form.getByRole("switch"));
    expect(preview(form)).toContain("Désactivée : le client ne la verra pas.");
  });

  it("range les zones par boutique et signale la gratuité", async () => {
    await open("Aghir");
    const groups = screen.getAllByRole("table", { hidden: true }).map((table) => table.textContent);
    expect(groups).toHaveLength(2);
    expect(groups[0]).toContain("0,000 TND · gratuit");
    expect(groups[1]).toContain("Ajim");
  });
});
