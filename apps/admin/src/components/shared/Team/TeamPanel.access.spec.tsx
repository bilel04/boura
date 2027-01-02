import { ApiError } from "@/lib/api/axios";
import { teamService } from "@/services/team";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TeamPanel } from "./TeamPanel";

vi.mock("@/lib/session", () => ({ useCurrentUser: () => ({ data: { id: "moi" } }) }));
vi.mock("@/components/shared/Header/Header", () => ({ Header: () => null }));

type User = Awaited<ReturnType<typeof teamService.list>>[number];

const password = "Secret-de-Amel-1";
const amel = {
  id: "amel", name: "Amel", email: "amel@boura.tn", role: "COURIER", shop: "MIDOUN",
  isActive: true, accessEndsOn: null, lastLoginAt: null, mustChangePassword: true,
} as unknown as User;
const taken = new ApiError(409, ["Un utilisateur avec cet email existe déjà"], "Conflict");
const silent = new ApiError(0, ["Erreur de connexion au serveur"], "Network Error");

const list = vi.spyOn(teamService, "list");
const create = vi.spyOn(teamService, "create");
const update = vi.spyOn(teamService, "update");

function open() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TeamPanel />
    </QueryClientProvider>,
  );
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const dialog = () => within(screen.getByRole("dialog"));

function fillNew(email = "amel@boura.tn") {
  open();
  click("Créer un compte");
  type("Nom", "Amel");
  type("E-mail de connexion", email);
  type(/^Mot de passe provisoire/, password);
  click("Créer le compte");
}

async function openAmel() {
  open();
  fireEvent.click((await screen.findAllByRole("button", { name: "Ouvrir le compte de Amel" }))[0]);
}

beforeEach(() => {
  list.mockReset().mockResolvedValue([amel]);
  create.mockReset();
  update.mockReset();
});
afterEach(cleanup);

it("signale dans la liste un compte jamais connecté", async () => {
  open();
  expect((await screen.findAllByText("Jamais connecté")).length).toBeGreaterThan(0);
});

describe("adresse déjà prise", () => {
  it("mène au compte existant sans en créer un second", async () => {
    create.mockRejectedValue(taken);
    fillNew(" AMEL@boura.tn ");

    expect(await screen.findByText("Cette adresse a déjà un compte")).toBeTruthy();
    await vi.waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText("E-mail de connexion")));
    click("Ouvrir ce compte");

    expect(dialog().getByRole("heading").textContent).toBe("Amel");
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("garde le message de l’API pour un autre refus 409", async () => {
    update.mockRejectedValue(new ApiError(409, ["Impossible de retirer le dernier administrateur actif"], "Conflict"));
    await openAmel();
    click("Enregistrer");

    expect(await screen.findByText(/dernier administrateur/)).toBeTruthy();
    expect(screen.queryByText("Cette adresse a déjà un compte")).toBeNull();
  });
});

describe("création sans réponse", () => {
  it("bloque une seconde création puis ouvre le compte trouvé, sans préparer de mot de passe", async () => {
    create.mockRejectedValue(silent);
    fillNew();

    expect(await screen.findByText("Nous ne savons pas si le compte est créé.")).toBeTruthy();
    click("Créer le compte");
    expect(create).toHaveBeenCalledTimes(1);

    click("Vérifier dans la liste");
    await vi.waitFor(() => expect(dialog().getByRole("heading").textContent).toBe("Amel"));
    expect(screen.getByText("Ce compte existe.")).toBeTruthy();
    expect(screen.queryByLabelText(/^Nouveau mot de passe provisoire/)).toBeNull();
  });

  it("rend le formulaire quand le compte n’existe pas", async () => {
    list.mockResolvedValue([]);
    create.mockRejectedValue(silent);
    fillNew();
    fireEvent.click(await screen.findByRole("button", { name: "Vérifier dans la liste" }));

    expect(await screen.findByText(/Aucun compte avec cette adresse/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Créer le compte" }).getAttribute("aria-disabled")).toBe("false");
    expect(screen.queryByText("Nous ne savons pas si le compte est créé.")).toBeNull();
  });

  it("reste quand la vérification échoue aussi", async () => {
    create.mockRejectedValue(silent);
    fillNew();
    await screen.findByText("Nous ne savons pas si le compte est créé.");
    list.mockRejectedValue(silent);
    click("Vérifier dans la liste");

    expect(await screen.findByText(/Toujours pas de réponse/)).toBeTruthy();
  });
});

describe("nouveau mot de passe d’un compte existant", () => {
  async function replacePassword() {
    await openAmel();
    expect(screen.queryByLabelText(/^Nouveau mot de passe provisoire/)).toBeNull();
    click("Donner un nouveau mot de passe");
    type(/^Nouveau mot de passe provisoire/, password);
    click("Remplacer le mot de passe");
  }

  it("le montre après l’enregistrement, jusqu’à « Fermer »", async () => {
    update.mockResolvedValue(amel);
    await replacePassword();

    expect(await screen.findByText("Le mot de passe est remplacé")).toBeTruthy();
    expect(screen.getAllByDisplayValue(password).some((input) => input.hasAttribute("readonly"))).toBe(true);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeTruthy();
    click("Fermer");
    expect(screen.queryByRole("dialog")).toBeNull();

    // Rien ne reste à la réouverture
    fireEvent.click(screen.getAllByRole("button", { name: "Ouvrir le compte de Amel" })[0]);
    click("Donner un nouveau mot de passe");
    expect(screen.getByLabelText<HTMLInputElement>(/^Nouveau mot de passe provisoire/).value).toBe("");
  });

  it("sans réponse, propose de renvoyer le même", async () => {
    update.mockRejectedValue(silent);
    await replacePassword();

    expect(await screen.findByText(/le même mot de passe sera posé/)).toBeTruthy();
    expect(screen.getByDisplayValue(password)).toBeTruthy();
  });

  it("referme le champ avec « Garder le mot de passe actuel »", async () => {
    await openAmel();
    click("Donner un nouveau mot de passe");
    click("Garder le mot de passe actuel");

    expect(screen.queryByLabelText(/^Nouveau mot de passe provisoire/)).toBeNull();
    expect(screen.getByRole("button", { name: "Enregistrer" })).toBeTruthy();
  });
});

describe("pendant un envoi", () => {
  it("ne laisse ni refermer le champ ni couper", async () => {
    let answer: (user: User) => void = () => {};
    update.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    await openAmel();
    click("Donner un nouveau mot de passe");
    type(/^Nouveau mot de passe provisoire/, password);
    click("Remplacer le mot de passe");

    click("Garder le mot de passe actuel");
    click("Couper l’accès");
    expect(screen.getByLabelText<HTMLInputElement>(/^Nouveau mot de passe provisoire/).value).toBe(password);
    expect(dialog().getByRole("heading").textContent).toBe("Amel");
    answer(amel);

    expect(await screen.findByText("Le mot de passe est remplacé")).toBeTruthy();
    expect(screen.getAllByDisplayValue(password).some((input) => input.hasAttribute("readonly"))).toBe(true);
  });
});

it("une coupure sans réponse ne parle pas du mot de passe saisi", async () => {
  list.mockResolvedValue([{ ...amel, role: "FLEURISTE" }]);
  update.mockRejectedValue(silent);
  await openAmel();
  click("Donner un nouveau mot de passe");
  type(/^Nouveau mot de passe provisoire/, password);
  click("Couper l’accès");
  click("Couper");
  expect((await screen.findAllByText(/si l’accès est coupé/)).length).toBeGreaterThan(0);
  fireEvent.click(screen.getAllByRole("button", { name: "Annuler" })[0]);

  expect(screen.getByText(/si l’accès est coupé/)).toBeTruthy();
  expect(screen.queryByText(/le mot de passe est remplacé/)).toBeNull();
});

describe("confirmation d’un accès administrateur", () => {
  it.each([
    [new ApiError(400, ["Mot de passe incorrect"], ""), /C’est le vôtre/],
    [new ApiError(429, ["Trop d’essais."], ""), /Rien n’a été enregistré\. Réessayez dans 15 minutes/],
  ])("garde la saisie après un refus (%#)", async (error, text) => {
    update.mockRejectedValue(error);
    await openAmel();
    fireEvent.click(screen.getByRole("radio", { name: "Admin" }));
    type(/^Votre mot de passe/, "Le-mien-1234!");
    click("Enregistrer");

    expect(await screen.findByText(text)).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>(/^Votre mot de passe/).value).toBe("Le-mien-1234!");
  });
});

it("dit quand la copie est refusée", async () => {
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: () => Promise.reject(new Error()) } });
  await openAmel();
  click("Donner un nouveau mot de passe");
  click("Proposer");
  click("Copier");

  expect(await screen.findByText("Copie impossible : sélectionnez le mot de passe.")).toBeTruthy();
});
