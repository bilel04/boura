import { teamService } from "@/services/team";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TeamPanel } from "./TeamPanel";

vi.mock("@/lib/session", () => ({ useCurrentUser: () => ({ data: { id: "moi" } }) }));
vi.mock("@/components/shared/Header/Header", () => ({ Header: () => null }));

const password = "Secret-de-Amel-1";
const list = vi.spyOn(teamService, "list");
const create = vi.spyOn(teamService, "create");

type Created = Awaited<ReturnType<typeof teamService.create>>;

async function createAccount(accessEmailSent: boolean, answer = async () => ({ accessEmailSent }) as Created) {
  create.mockImplementation(answer);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TeamPanel />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Créer un compte" }));
  fireEvent.change(screen.getByLabelText("Nom"), { target: { value: "Amel" } });
  fireEvent.change(screen.getByLabelText("E-mail de connexion"), { target: { value: "amel@boura.tn" } });
  fireEvent.change(screen.getByLabelText(/^Mot de passe provisoire/), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: "Créer le compte" }));
}

beforeEach(() => {
  list.mockResolvedValue([]);
  create.mockReset();
});
afterEach(cleanup);

describe("accès administrateur", () => {
  it("redemande le mot de passe de l’admin qui crée un admin", async () => {
    create.mockResolvedValue({ accessEmailSent: true } as Created);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <TeamPanel />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Créer un compte" }));
    expect(screen.queryByLabelText(/^Votre mot de passe/)).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "Admin" }));
    fireEvent.change(screen.getByLabelText("Nom"), { target: { value: "Amel" } });
    fireEvent.change(screen.getByLabelText("E-mail de connexion"), { target: { value: "amel@boura.tn" } });
    fireEvent.change(screen.getByLabelText(/^Mot de passe provisoire/), { target: { value: password } });
    fireEvent.change(screen.getByLabelText(/^Votre mot de passe/), { target: { value: "Le-mien-1234!" } });
    fireEvent.click(screen.getByRole("button", { name: "Créer le compte" }));

    await vi.waitFor(() => expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ role: "ADMIN", currentPassword: "Le-mien-1234!" }),
    ));
  });
});

describe("création d’un compte", () => {
  it("garde le mot de passe à l’écran quand l’e-mail n’est pas parti", async () => {
    await createAccount(false);

    expect(await screen.findByText(/n’a pas abouti/)).toBeTruthy();
    // Le formulaire reste dans la page, masqué : le champ en lecture seule est celui qu’on montre
    expect(screen.getAllByDisplayValue(password).some((input) => input.hasAttribute("readonly"))).toBe(true);
    // Échap ne doit pas faire perdre le mot de passe
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("montre le mot de passe du compte, même si la saisie a changé pendant l’envoi", async () => {
    let answer: (result: Created) => void = () => {};
    await createAccount(false, () => new Promise((resolve) => { answer = resolve; }));
    await vi.waitFor(() => expect(create).toHaveBeenCalled());

    fireEvent.click(screen.getByRole("button", { name: "Proposer" }));
    answer({ accessEmailSent: false } as Created);

    await screen.findByText(/n’a pas abouti/);
    expect(screen.getByDisplayValue(password).hasAttribute("readonly")).toBe(true);
  });

  it("ferme la fenêtre quand l’e-mail est parti", async () => {
    await createAccount(true);

    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ email: "amel@boura.tn", password }));
  });
});
