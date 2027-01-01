import { ApiError } from "@/lib/api/axios";
import * as account from "@/services/account";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LoginForm } from "./LoginForm";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

const login = vi.spyOn(account, "login");
let online = true;
vi.spyOn(navigator, "onLine", "get").mockImplementation(() => online);

const refusal = (status: number, message = "") => new ApiError(status, [message], "");
const email = () => screen.getByLabelText<HTMLInputElement>("E-mail");
const password = () => screen.getByLabelText<HTMLInputElement>("Mot de passe");
const button = () => screen.getByRole("button", { name: /Se connecter|Connexion en cours/ });

function send() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <LoginForm />
    </QueryClientProvider>,
  );
  fireEvent.change(email(), { target: { value: "amel@boura.tn" } });
  fireEvent.change(password(), { target: { value: "Secret-de-Amel-1" } });
  fireEvent.click(button());
}

beforeEach(() => {
  online = true;
  login.mockReset();
  replace.mockReset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("échecs de connexion", () => {
  it.each([
    ["400", refusal(400), "E-mail ou mot de passe incorrect."],
    ["401 identifiants", refusal(401, "Identifiants invalides"), "E-mail ou mot de passe incorrect."],
    ["401 compte désactivé", refusal(401, "Compte désactivé"), "E-mail ou mot de passe incorrect."],
    ["403", refusal(403), "Le service est momentanément indisponible."],
    ["429 sans minutes", refusal(429, "Trop d’essais."), "Réessayez dans 15 minutes."],
    ["500", refusal(500), "Le service est momentanément indisponible."],
    ["sans réponse, en ligne", refusal(0), "Le service est momentanément indisponible."],
  ])("%s", async (_case, error, text) => {
    login.mockRejectedValue(error);
    send();

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(text);
    expect(alert.textContent).not.toMatch(/désactivé|Identifiants invalides/);
    expect(email().value).toBe("amel@boura.tn");
    expect(password().value).toBe("Secret-de-Amel-1");
  });

  it("dit qu'on est hors ligne", async () => {
    online = false;
    login.mockRejectedValue(refusal(0));
    send();

    expect((await screen.findByRole("alert")).textContent).toContain("Vous êtes hors ligne.");
  });

  it("donne l'heure de Tunis à partir des minutes de l'API", async () => {
    vi.useFakeTimers({ now: new Date("2027-01-01T14:10:00Z"), shouldAdvanceTime: true });
    login.mockRejectedValue(refusal(429, "Trop de requêtes. Veuillez réessayer dans 12 minute(s)."));
    send();

    expect((await screen.findByRole("alert")).textContent).toContain("Réessayez à partir de 15 h 22.");
  });

  it("met le focus sur le mot de passe après un refus", async () => {
    login.mockRejectedValue(refusal(401));
    send();

    await vi.waitFor(() => expect(document.activeElement).toBe(password()));
  });
});

it("n'envoie qu'une fois, et garde le focus pendant l'envoi", async () => {
  login.mockReturnValue(new Promise(() => {}));
  send();

  await vi.waitFor(() => expect(button().getAttribute("aria-disabled")).toBe("true"));
  button().focus();
  fireEvent.click(button());

  expect(login).toHaveBeenCalledTimes(1);
  expect(document.activeElement).toBe(button());
  expect(password().readOnly).toBe(true);
});
