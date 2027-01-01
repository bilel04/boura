import { api, ApiError } from "@/lib/api/axios";
import { currentUserKey } from "@/lib/session";
import * as account from "@/services/account";
import type { Role } from "@/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChangePasswordForm } from "./ChangePasswordForm";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

const change = vi.spyOn(account, "changePassword");
const get = vi.spyOn(api, "get");

const NEW = "Nouveau-Secret-1";
const refusal = (status: number, message = "") => new ApiError(status, [message], "");
const userOf = (mustChangePassword: boolean, role: Role = "ADMIN") => ({ id: "1", role, mustChangePassword });
const me = (mustChangePassword: boolean, role?: Role) => ({ data: userOf(mustChangePassword, role) });

const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
const type = (label: string, value: string) => fireEvent.change(field(label), { target: { value } });

function open(forced = true) {
  const client = new QueryClient();
  client.setQueryData(currentUserKey, userOf(forced));
  render(
    <QueryClientProvider client={client}>
      <ChangePasswordForm />
    </QueryClientProvider>,
  );
}

function send(values: { current?: string; next?: string; confirmation?: string } = {}) {
  type("Mot de passe actuel", values.current ?? "Ancien-Secret-1");
  type("Nouveau mot de passe", values.next ?? NEW);
  type("Confirmer le nouveau mot de passe", values.confirmation ?? values.next ?? NEW);
  fireEvent.click(screen.getByRole("button", { name: "Enregistrer et continuer" }));
}

const criterion = (label: string) => screen.getByText(label, { selector: "li", exact: false }).textContent;

beforeEach(() => {
  change.mockReset();
  get.mockReset();
  replace.mockReset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("critères", () => {
  it.each([
    ["12 caractères", "abcdefghijk", "abcdefghijkl"],
    ["Une majuscule", "a", "A"],
    ["Une minuscule", "A", "a"],
    ["Un chiffre", "a", "1"],
    ["Un caractère spécial", "a", "-"],
  ])("%s", (label, missing, met) => {
    open();
    type("Nouveau mot de passe", missing);
    expect(criterion(label)).toContain("à faire");
    type("Nouveau mot de passe", met);
    expect(criterion(label)).toContain("rempli");
  });

  it("refuse l'identique à l'actuel", () => {
    open();
    type("Mot de passe actuel", NEW);
    type("Nouveau mot de passe", NEW);
    expect(criterion("Différent de l’actuel")).toContain("à faire");
  });

  it("suit la concordance", () => {
    open();
    type("Nouveau mot de passe", NEW);
    type("Confirmer le nouveau mot de passe", "Nouveau");
    expect(screen.getByText("Pas encore identique au nouveau mot de passe.")).toBeTruthy();
    type("Confirmer le nouveau mot de passe", NEW);
    expect(screen.getByText("Les deux mots de passe sont identiques.")).toBeTruthy();
  });

  it("annonce le total après une pause dans la frappe", async () => {
    vi.useFakeTimers();
    open();
    type("Nouveau mot de passe", "Abc");
    expect(screen.queryByText("2 critères sur 6 remplis")).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(600));
    expect(screen.getByText("2 critères sur 6 remplis")).toBeTruthy();
  });

  it("ne passe au rouge qu'à l'envoi", async () => {
    open();
    type("Nouveau mot de passe", "abc");
    expect(screen.queryByRole("alert")).toBeNull();
    send({ next: "abc" });
    expect(await screen.findByText("Il manque encore des critères ci-dessous.")).toBeTruthy();
    expect(change).not.toHaveBeenCalled();
  });
});

describe("après l'envoi", () => {
  it.each([
    ["ADMIN", "/dashboard", "Tableau de bord"],
    ["FLEURISTE", "/workshop", "Atelier"],
    ["COURIER", "/tour", "Ma tournée"],
  ] as const)("mène %s à sa page", async (role, path, label) => {
    change.mockResolvedValue();
    get.mockResolvedValue(me(false, role));
    open();
    send();

    await vi.waitFor(() => expect(replace).toHaveBeenCalledWith(path));
    expect(screen.getByText(`Ouverture : ${label}…`)).toBeTruthy();
  });

  it.each([
    [refusal(400, "Mot de passe actuel incorrect"), /Reprenez celui reçu/],
    [refusal(400, "Le mot de passe est trop long"), /trop long/],
    [refusal(429), /n’a pas changé\. Réessayez dans 15 minutes/],
    [refusal(403), /n’a pas pu être mis à jour/],
  ])("garde la saisie après un refus (%#)", async (error, text) => {
    change.mockRejectedValue(error);
    open();
    send();

    expect(await screen.findByText(text)).toBeTruthy();
    expect(field("Nouveau mot de passe").value).toBe(NEW);
  });

  it.each([0, 502])("ne conclut rien sans réponse (%s)", async (status) => {
    change.mockRejectedValue(refusal(status));
    open();
    send();

    expect(await screen.findByText("Nous ne savons pas si votre mot de passe a changé.")).toBeTruthy();
    // jsdom n'applique pas la feuille de style : le formulaire est seulement marqué masqué
    expect(screen.getByRole("button", { name: /Enregistrer/ }).closest("form")!.className).toBe("hidden");
  });
});

describe("vérifier, sans rien renvoyer", () => {
  async function verify(forced = true) {
    change.mockRejectedValue(refusal(0));
    open(forced);
    send();
    fireEvent.click(await screen.findByRole("button", { name: "Vérifier" }));
  }

  it("il a changé : ouvre la page du compte", async () => {
    get.mockResolvedValue(me(false, "COURIER"));
    await verify();

    await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/tour"));
    expect(change).toHaveBeenCalledTimes(1);
  });

  it.each([
    [true, true],
    [false, false],
  ])("il n'a pas changé : rend la saisie (obligatoire : %s)", async (forced, mustChange) => {
    get.mockResolvedValue(me(mustChange));
    await verify(forced);

    expect(await screen.findByText(/Rien ne confirme que votre mot de passe a changé/)).toBeTruthy();
    expect(field("Nouveau mot de passe").value).toBe(NEW);
    expect(replace).not.toHaveBeenCalled();
  });

  it("puis l’actuel est refusé : le nouveau est sans doute en place", async () => {
    get.mockResolvedValue(me(true));
    await verify();
    await screen.findByText(/Rien ne confirme/);
    change.mockRejectedValue(refusal(400, "Mot de passe actuel incorrect"));
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer et continuer" }));

    expect(await screen.findByText(/le nouveau est sans doute déjà en place/)).toBeTruthy();
  });

  it("session fermée : demande de se reconnecter", async () => {
    get.mockRejectedValue(refusal(401));
    await verify();

    expect(await screen.findByText("Votre session est fermée.")).toBeTruthy();
  });

  it("toujours sans réponse : le dit et reste", async () => {
    get.mockRejectedValue(refusal(0));
    await verify();

    expect(await screen.findByText(/Toujours pas de réponse/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Vérifier" })).toBeTruthy();
  });
});

describe("changé, mais session non relue", () => {
  it("propose de continuer, et redit que le mot de passe a changé", async () => {
    change.mockResolvedValue();
    get.mockRejectedValue(refusal(0));
    open();
    send();

    fireEvent.click(await screen.findByRole("button", { name: "Continuer" }));
    expect(await screen.findByText(/reste bien changé/)).toBeTruthy();
  });

  it("sans session, ne laisse que « Se reconnecter »", async () => {
    change.mockResolvedValue();
    get.mockRejectedValue(refusal(401));
    open();
    send();

    expect(await screen.findByRole("button", { name: "Se reconnecter" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Continuer" })).toBeNull();
    expect(screen.getByText("Votre mot de passe a changé.")).toBeTruthy();
  });
});

it("un changement volontaire ne parle pas de provisoire", () => {
  open(false);
  expect(screen.getByText("Choisissez un nouveau mot de passe.")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Revenir sans changer" }).getAttribute("href")).toBe("/dashboard");
});
