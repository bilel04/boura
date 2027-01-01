import { bouquetService } from "@/services/bouquets";
import type { Bouquet } from "@/types/bouquet";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BouquetsView } from "./BouquetsView";
import { CatalogQuality } from "./CatalogQuality";

const router = { replace: vi.fn() };
let address = "check=photo";
vi.mock("next/navigation", () => ({ useRouter: () => router, useSearchParams: () => new URLSearchParams(address) }));
vi.mock("@/components/shared/Header/Header", () => ({ Header: () => null }));

window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as never;

window.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
const list = vi.spyOn(bouquetService, "getAll");
const quality = vi.spyOn(bouquetService, "quality");
const page = (data: Bouquet[]) => ({ data, total: data.length, page: 1, limit: 10, totalPages: 1 }) as never;

function show(view: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const tree = (next: ReactNode) => <QueryClientProvider client={client}>{next}</QueryClientProvider>;
  const { rerender } = render(tree(view));
  return (next: ReactNode) => rerender(tree(next));
}

beforeEach(() => {
  vi.clearAllMocks();
  address = "check=photo";
  list.mockResolvedValue(page([]));
});
afterEach(cleanup);

describe("liste ouverte sur une vérification", () => {
  it("demande la liste filtrée, montre la pastille et le nombre", async () => {
    list.mockResolvedValue(page([{ id: "1", name: "Rosée", status: "available", compositions: [], effectivePrice: 0 } as unknown as Bouquet]));
    show(<BouquetsView />);
    expect((await screen.findByText("1 bouquet")).getAttribute("role")).toBe("status");
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ check: "photo" }));
    expect(screen.getAllByText("Prix sur demande").length).toBeGreaterThan(0);
  });

  it("retire le filtre et le paramètre de l'adresse", async () => {
    show(<BouquetsView />);
    fireEvent.click(screen.getByRole("button", { name: "Retirer le filtre Photo manquante" }));
    expect(router.replace).toHaveBeenCalledWith("/bouquets", { scroll: false });
  });

  it("dit qu'il n'y a plus rien à vérifier", async () => {
    show(<BouquetsView />);
    expect(await screen.findByRole("heading", { name: "Plus rien à vérifier ici" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Retour au tableau de bord" }).getAttribute("href")).toBe("/dashboard");
    fireEvent.click(screen.getByRole("button", { name: "Voir tous les bouquets" }));
    expect(router.replace).toHaveBeenCalledWith("/bouquets", { scroll: false });
  });

  it("ne reprend le focus qu'une fois après une correction", async () => {
    const bouquet = { id: "1", name: "Rosée", status: "available", compositions: [], images: { main: "", gallery: [] }, description: "", effectivePrice: 10 } as unknown as Bouquet;
    list.mockResolvedValue(page([bouquet]));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><BouquetsView /></QueryClientProvider>);
    const opener = (await screen.findAllByRole("button", { name: "Modifier Rosée" }))[0];
    fireEvent.click(opener);
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    list.mockResolvedValue(page([]));
    (document.activeElement as HTMLElement).blur();
    await client.invalidateQueries();
    const chip = screen.getByRole("button", { name: "Retirer le filtre Photo manquante" });
    await waitFor(() => expect(document.activeElement).toBe(chip));

    chip.blur();
    list.mockResolvedValue(page([{ ...bouquet, id: "2", name: "Aube" }]));
    await client.invalidateQueries();
    await screen.findAllByText("Aube");
    expect(document.activeElement).toBe(document.body);
  });

  it("ignore un paramètre inconnu", async () => {
    address = "check=prix";
    show(<BouquetsView />);
    expect(await screen.findByRole("heading", { name: "Aucun bouquet" })).toBeTruthy();
    expect(screen.queryByText("À vérifier")).toBeNull();
  });
});

describe("qualité du catalogue au tableau de bord", () => {
  it("ouvre chaque liste filtrée, sans lien pour un compteur à zéro", async () => {
    quality.mockResolvedValue({ photo: 1, description: 2, outOfStock: 0, onRequest: 1 });
    show(<CatalogQuality />);
    const photo = await screen.findByRole("link", { name: "Photo manquante : 1 bouquet" });
    expect(photo.getAttribute("href")).toBe("/bouquets?check=photo");
    expect(screen.getByRole("link", { name: "Description courte : 2 bouquets" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /En rupture/ })).toBeNull();
  });

  it("dit que tout est en ordre, le prix sur demande restant une information", async () => {
    quality.mockResolvedValue({ photo: 0, description: 0, outOfStock: 0, onRequest: 3 });
    show(<CatalogQuality />);
    expect(await screen.findByText("Tout est en ordre")).toBeTruthy();
    expect(screen.queryByText("À corriger")).toBeNull();
    expect(screen.getByRole("link", { name: "Prix sur demande : 3 bouquets" })).toBeTruthy();
  });

  it("permet de réessayer après une erreur", async () => {
    quality.mockRejectedValueOnce(new Error("panne")).mockResolvedValue({ photo: 0, description: 0, outOfStock: 0, onRequest: 0 });
    show(<CatalogQuality />);
    fireEvent.click(await screen.findByRole("button", { name: "Réessayer" }));
    await waitFor(() => expect(screen.getByText("Tout est en ordre")).toBeTruthy());
  });
});

describe("liste ouverte depuis une couleur", () => {
  it("filtre sur la couleur et permet de retirer la pastille", async () => {
    address = "color=poudre";
    show(<BouquetsView />);
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ colorId: "poudre" }));
    fireEvent.click(screen.getByRole("button", { name: /Retirer le filtre couleur/ }));
    expect(router.replace).toHaveBeenCalledWith("/bouquets", { scroll: false });
  });

  it("rend le focus à la pastille quand le bouquet perd la couleur", async () => {
    address = "color=poudre";
    const one = { id: "1", name: "Rosée", status: "available", compositions: [], images: {}, description: "", effectivePrice: 10 } as unknown as Bouquet;
    list.mockResolvedValueOnce(page([one]));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><BouquetsView /></QueryClientProvider>);
    const edit = (await screen.findAllByRole("button", { name: /Modifier/ }))[0];
    fireEvent.click(edit);
    fireEvent.click(await screen.findByRole("button", { name: "Fermer" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    list.mockResolvedValue(page([]));
    (document.activeElement as HTMLElement).blur();
    await client.refetchQueries({ queryKey: ["bouquets"] });

    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole("button", { name: /Retirer le filtre couleur/ })),
    );
  });
});
