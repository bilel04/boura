import { api, ApiError } from "@/lib/api/axios";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { errorStateOf } from "./LoadError/useLoadFailure";
import { SessionGate } from "./SessionGate";

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/orders",
  useRouter: () => ({ replace }),
}));

const unreachable = () => new ApiError(0, ["réseau"], "Network Error");
const serverError = (requestId?: string) =>
  new ApiError(500, ["panne"], "Internal Server Error", "/auth/me", requestId);
const admin = { data: { id: "1", role: "ADMIN", mustChangePassword: false } };

const get = vi.spyOn(api, "get");
let online = true;
vi.spyOn(navigator, "onLine", "get").mockImplementation(() => online);

function network(value: boolean) {
  online = value;
  window.dispatchEvent(new Event(value ? "online" : "offline"));
}

/** Laisse passer le temps, l'essai supplémentaire de la requête compris. */
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

async function open() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });
  render(
    <QueryClientProvider client={client}>
      <SessionGate>
        <p>Contenu</p>
      </SessionGate>
    </QueryClientProvider>,
  );
  await wait(1100);
}

const title = () => screen.getByRole("heading", { level: 1 }).textContent;
const button = () => screen.getByRole<HTMLButtonElement>("button", { name: /Réessayer|Connexion/ });
const busy = () => button().getAttribute("aria-disabled") === "true";
const countdown = () => screen.getByText(/Nouvel essai dans/);

beforeEach(() => {
  vi.useFakeTimers();
  online = true;
  get.mockReset();
  replace.mockReset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("choix de l'état", () => {
  it.each([
    ["coupure réseau", unreachable(), true, "unreachable"],
    ["réponse 500", serverError(), true, "server"],
    ["réponse 503", new ApiError(503, [], ""), true, "server"],
    ["réponse 403", new ApiError(403, [], ""), true, "server"],
    ["réponse 404", new ApiError(404, [], ""), true, "server"],
    ["réponse 429", new ApiError(429, [], ""), true, "server"],
    ["erreur imprévue", new Error("?"), true, "unreachable"],
    ["hors ligne", serverError(), false, "offline"],
  ])("%s", (_cas, error, isOnline, state) => {
    expect(errorStateOf(error, isOnline)).toBe(state);
  });

  it("affiche l'aide repliée quand l'API est injoignable", async () => {
    get.mockRejectedValue(unreachable());
    await open();

    expect(title()).toBe("Impossible de joindre Boura");
    expect(screen.getByRole("group").hasAttribute("open")).toBe(false);
    expect(screen.getByText("Prévenez le support.")).toBeTruthy();
  });

  it("montre le début de l'identifiant de requête sur une erreur 500", async () => {
    get.mockRejectedValue(serverError("5102b7d8-1111-2222-3333-444455556666"));
    await open();

    expect(title()).toBe("Un problème est survenu de notre côté");
    expect(screen.getByText("5102b7d8")).toBeTruthy();
    expect(screen.queryByText(/Support :/)).toBeNull();
  });

  it("n'invente aucune référence", async () => {
    get.mockRejectedValue(serverError());
    await open();

    expect(screen.queryByText(/Référence/)).toBeNull();
  });

  it("renvoie toujours un 401 vers la connexion", async () => {
    get.mockRejectedValue(new ApiError(401, [], ""));
    await open();

    expect(replace).toHaveBeenCalledWith("/login");
    expect(screen.queryByRole("heading")).toBeNull();
  });
});

describe("tentative", () => {
  it("neutralise le bouton sans changer d'écran, et ne part qu'une fois", async () => {
    get.mockRejectedValue(serverError("abcdef12-0000"));
    await open();
    get.mockReset().mockReturnValue(new Promise(() => {}));

    button().focus();
    fireEvent.click(button());
    fireEvent.click(button());
    await wait(100);

    expect(busy()).toBe(true);
    expect(button().disabled).toBe(false);
    expect(document.activeElement).toBe(button());
    expect(button().getAttribute("aria-busy")).toBe("true");
    expect(button().textContent).toBe("Connexion en cours…");
    expect(title()).toBe("Un problème est survenu de notre côté");
    expect(screen.getByText("abcdef12")).toBeTruthy();
    expect(countdown().className).toContain("invisible");
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("rend la page dès que l'API répond", async () => {
    get.mockRejectedValue(unreachable());
    await open();
    get.mockResolvedValue(admin);

    fireEvent.click(button());
    await wait(100);

    expect(screen.getByText("Contenu")).toBeTruthy();
  });
});

describe("compte à rebours", () => {
  it("décompte, relance à 15 s puis repart de zéro", async () => {
    get.mockRejectedValue(unreachable());
    await open();
    await wait(3000);
    expect(countdown().textContent).toBe("Nouvel essai dans 12 s");
    get.mockClear();

    await wait(12_000);
    expect(get).toHaveBeenCalledTimes(1);

    await wait(1100);
    expect(countdown().textContent).toMatch(/1[45] s/);
    expect(busy()).toBe(false);
  });

  it("repart de zéro après un clic", async () => {
    get.mockRejectedValue(unreachable());
    await open();
    await wait(8000);

    fireEvent.click(button());
    await wait(1100);

    expect(countdown().textContent).toMatch(/1[45] s/);
  });
});

describe("réseau", () => {
  it("passe hors ligne sur `offline`, sans compte à rebours ni essai automatique", async () => {
    get.mockRejectedValue(unreachable());
    await open();
    get.mockClear();

    await act(async () => network(false));
    await wait(60_000);

    expect(title()).toBe("Vous êtes hors ligne");
    expect(screen.queryByText(/Nouvel essai/)).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });

  it("relance sur `online` en gardant l'écran pendant la tentative", async () => {
    online = false;
    get.mockRejectedValue(unreachable());
    await open();
    expect(title()).toBe("Vous êtes hors ligne");
    get.mockReset().mockReturnValue(new Promise(() => {}));

    await act(async () => network(true));
    await wait(100);

    expect(get).toHaveBeenCalledTimes(1);
    expect(busy()).toBe(true);
    expect(title()).toBe("Vous êtes hors ligne");
  });

  it("garde la page déjà chargée quand le réseau tombe", async () => {
    get.mockResolvedValue(admin);
    await open();

    await act(async () => network(false));

    expect(screen.getByText("Contenu")).toBeTruthy();
  });
});
