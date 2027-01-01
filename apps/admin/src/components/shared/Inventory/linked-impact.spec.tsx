import { bouquetService } from "@/services/bouquets";
import { colorService } from "@/services/colors";
import { inventoryService } from "@/services/inventory";
import type { Bouquet } from "@/types/bouquet";
import type { Color } from "@/types/color";
import type { InventoryItem } from "@/types/inventory";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ColorsView } from "../Color/ColorsView";
import { InventoryView } from "./InventoryView";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/shared/Header/Header", () => ({ Header: () => null }));

window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as never;
window.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const list = vi.spyOn(bouquetService, "getAll");
const colors = vi.spyOn(colorService, "getAll");
const deactivate = vi.spyOn(colorService, "remove");
const products = vi.spyOn(inventoryService, "getAll");
const stats = vi.spyOn(inventoryService, "getStats");

const page = (data: Bouquet[], total = data.length) =>
  ({ data, total, page: 1, limit: 10, totalPages: Math.max(1, Math.ceil(total / 10)) }) as never;

const rose = {
  id: "rose", name: "Rose rouge", description: "", unit: "tige", price: 3,
  stockQuantity: 0, stockAlertThreshold: 20, maxStock: 100, isAvailable: true,
} as unknown as InventoryItem;
const line = (productId: string, name: string, quantity: number, stockQuantity: number, stockAlertThreshold = 20) =>
  ({ productId, quantity, product: { name, stockQuantity, stockAlertThreshold } });
const bouquet = (name: string, status: Bouquet["status"], lines = [line("rose", "Rose rouge", 15, 0)]) =>
  ({ id: name, name, status, compositions: lines, images: {} }) as unknown as Bouquet;
const color = (id: string, name: string, hex: string, bouquetCount = 0) =>
  ({ id, name, slug: id, hex, bouquetCount, isActive: true, displayOrder: 1 }) as Color;

function show(view: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}>{view}</QueryClientProvider>);
  return client;
}

// Le tableau et les cartes sont tous deux dans le DOM : le premier bouton suffit
const openPanel = async () =>
  fireEvent.click((await screen.findAllByRole("button", { name: "Bouquets concernés par Rose rouge" }))[0]);

beforeEach(() => {
  vi.clearAllMocks();
  products.mockResolvedValue({ data: [rose], total: 1, page: 1, limit: 5, totalPages: 1 } as never);
  stats.mockResolvedValue({ totalItems: 1, lowStockCount: 0, totalValue: 0 } as never);
});
afterEach(cleanup);

describe("bouquets concernés par un produit", () => {
  it("montre les deux compositions et leur état public", async () => {
    list.mockResolvedValue(page([
      bouquet("Passion", "out_of_stock", [line("rose", "Rose rouge", 15, 0), line("euc", "Eucalyptus", 5, 2)]),
      bouquet("Secret", "retired"),
    ]));
    show(<InventoryView />);
    await openPanel();

    expect(await screen.findByText("2 bouquets, 1 seul a une fiche publique")).toBeTruthy();
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ productId: "rose", page: 1 }));
    expect(screen.getByText("Revient en vente dès 20 en stock pour ce produit.")).toBeTruthy();
    expect(screen.getByText("Il manque aussi : Eucalyptus.")).toBeTruthy();
    expect(screen.getByText("Le site n’affiche ni la carte, ni la fiche.")).toBeTruthy();
  });

  it("distingue aucune composition d'un chargement en échec", async () => {
    list.mockRejectedValue(new Error("hors ligne"));
    show(<InventoryView />);
    await openPanel();

    expect(await screen.findByText("Données indisponibles")).toBeTruthy();
    expect(screen.queryByText("Aucune composition")).toBeNull();

    list.mockResolvedValue(page([]));
    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText("Aucune composition")).toBeTruthy();
  });

  it("garde la recherche après la fermeture", async () => {
    list.mockResolvedValue(page([]));
    show(<InventoryView />);
    const search = screen.getByRole("textbox", { name: "Rechercher un produit" });
    fireEvent.change(search, { target: { value: "rose" } });
    await openPanel();
    await screen.findByText("Aucune composition");

    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect((search as HTMLInputElement).value).toBe("rose");
  });
});

describe("cas limites du volet et du focus", () => {
  const stocked = (stockQuantity: number) => ({ ...rose, stockQuantity, stockAlertThreshold: 5 });
  const inventory = (data: InventoryItem[]) =>
    ({ data, total: data.length, page: 1, limit: 5, totalPages: 1 }) as never;

  it("propose les bouquets même au-dessus du seuil d'alerte", async () => {
    products.mockResolvedValue(inventory([stocked(8)]));
    list.mockResolvedValue(page([bouquet("Passion", "out_of_stock", [line("rose", "Rose rouge", 15, 8, 5)])]));
    show(<InventoryView />);
    await openPanel();

    expect(await screen.findByText("Revient en vente dès 15 en stock pour ce produit.")).toBeTruthy();
  });

  it("explique la rupture avec le stock à jour, pas celui de la liste", async () => {
    products.mockResolvedValue(inventory([stocked(40)]));
    list.mockResolvedValue(page([bouquet("Passion", "out_of_stock", [line("rose", "Rose rouge", 15, 3, 5)])]));
    show(<InventoryView />);
    await openPanel();

    expect(await screen.findByText("15 par bouquet · 3 en stock")).toBeTruthy();
    expect(screen.getByText("Rose rouge · 3 en stock")).toBeTruthy();
    expect(screen.getByText("Revient en vente dès 15 en stock pour ce produit.")).toBeTruthy();
  });

  it("rend le focus à la recherche quand le réassort vide la liste filtrée", async () => {
    products.mockResolvedValueOnce(inventory([rose])).mockResolvedValue(inventory([]));
    list.mockResolvedValue(page([]));
    vi.spyOn(inventoryService, "updateStock").mockResolvedValue({ ...rose, stockQuantity: 50 });
    show(<InventoryView />);
    await openPanel();
    fireEvent.click(await screen.findByRole("button", { name: "Réapprovisionner" }));
    fireEvent.change(await screen.findByRole("spinbutton"), { target: { value: "50" } });
    fireEvent.click(screen.getByRole("button", { name: "Ajouter au stock" }));

    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Rechercher un produit" })),
    );
  });
});

describe("désactivation d'une couleur", () => {
  beforeEach(() => {
    colors.mockResolvedValue([color("poudre", "Rose poudré", "#E8B4BC", 4), color("ancien", "Rose ancien", "#DCAAB2")]);
  });
  const ask = async (name: string) =>
    fireEvent.click((await screen.findAllByRole("button", { name: `Désactiver ${name}` }))[0]);

  it("signale la teinte proche en toutes lettres", async () => {
    show(<ColorsView />);
    expect((await screen.findAllByText(/Teinte proche : Rose ancien/)).length).toBeGreaterThan(0);
  });

  it("nomme les bouquets et renvoie vers eux sans proposer de désactiver", async () => {
    list.mockResolvedValue(page(["A", "B", "C"].map((name) => bouquet(name, "available")), 4));
    show(<ColorsView />);
    await ask("Rose poudré");

    const dialog = await screen.findByRole("alertdialog");
    expect(await within(dialog).findByText("4 bouquets portent cette couleur")).toBeTruthy();
    expect(within(dialog).getByText("et 1 autre")).toBeTruthy();
    expect(within(dialog).getByRole("link", { name: "Voir les bouquets" }).getAttribute("href")).toBe("/bouquets?color=poudre");
    expect(within(dialog).queryByRole("button", { name: "Désactiver" })).toBeNull();
  });

  it("ne permet de désactiver qu'une fois le zéro confirmé", async () => {
    list.mockRejectedValueOnce(new Error("hors ligne"));
    deactivate.mockResolvedValue({ message: "" });
    show(<ColorsView />);
    await ask("Rose ancien");

    const dialog = await screen.findByRole("alertdialog");
    expect(await within(dialog).findByText("Nombre de bouquets indisponible")).toBeTruthy();
    expect(within(dialog).queryByRole("button", { name: "Désactiver" })).toBeNull();

    list.mockResolvedValue(page([]));
    fireEvent.click(within(dialog).getByRole("button", { name: "Réessayer" }));
    expect(await within(dialog).findByText("0 bouquet concerné")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Désactiver" }));
    await waitFor(() => expect(deactivate).toHaveBeenCalledWith("ancien"));
  });

  it("retire « Désactiver » quand la vérification suivante échoue", async () => {
    list.mockResolvedValueOnce(page([])).mockRejectedValue(new Error("hors ligne"));
    const client = show(<ColorsView />);
    await ask("Rose ancien");
    const dialog = await screen.findByRole("alertdialog");
    await within(dialog).findByRole("button", { name: "Désactiver" });

    await client.refetchQueries({ queryKey: ["bouquets"] });

    expect(await within(dialog).findByText("Nombre de bouquets indisponible")).toBeTruthy();
    expect(within(dialog).queryByRole("button", { name: "Désactiver" })).toBeNull();
  });

  it("montre le refus de l'API si un bouquet a pris la couleur entre-temps", async () => {
    list.mockResolvedValue(page([]));
    deactivate.mockRejectedValue(new Error("Impossible de désactiver : 1 bouquet la porte."));
    show(<ColorsView />);
    await ask("Rose ancien");

    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(await within(dialog).findByRole("button", { name: "Désactiver" }));

    expect(await within(dialog).findByText("Impossible de désactiver : 1 bouquet la porte.")).toBeTruthy();
    expect(within(dialog).getByRole("link", { name: "Voir les bouquets" })).toBeTruthy();
    expect(within(dialog).queryByRole("button", { name: "Désactiver" })).toBeNull();
  });
});
