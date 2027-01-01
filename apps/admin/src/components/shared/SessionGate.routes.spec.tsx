import { api, ApiError } from "@/lib/api/axios";
import type { Role } from "@/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SessionGate } from "./SessionGate";

const replace = vi.fn();
let path = "/";
vi.mock("next/navigation", () => ({
  usePathname: () => path,
  useRouter: () => ({ replace }),
}));

const get = vi.spyOn(api, "get");
const user = (role: Role, mustChangePassword = false) => ({ data: { id: "1", role, mustChangePassword } });

function open(pathname: string) {
  path = pathname;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SessionGate>
        <p>Contenu</p>
      </SessionGate>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  get.mockReset();
  replace.mockReset();
});
afterEach(cleanup);

describe("arrivée sur /", () => {
  it.each([
    ["sans session", null, "/login"],
    ["mot de passe à changer", user("ADMIN", true), "/change-password"],
    ["gérante", user("ADMIN"), "/dashboard"],
    ["fleuriste", user("FLEURISTE"), "/workshop"],
    ["livreur", user("COURIER"), "/tour"],
  ])("%s", async (_case, answer, target) => {
    if (answer) get.mockResolvedValue(answer);
    else get.mockRejectedValue(new ApiError(401, [], ""));
    open("/");

    await vi.waitFor(() => expect(replace).toHaveBeenCalledWith(target));
    expect(screen.queryByText("Contenu")).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("Ouverture de votre espace…");
  });
});

it.each(["FLEURISTE", "COURIER"] as const)("renvoie %s du tableau de bord sans le montrer", async (role) => {
  get.mockResolvedValue(user(role));
  open("/dashboard");

  await vi.waitFor(() => expect(replace).toHaveBeenCalled());
  expect(screen.queryByText("Contenu")).toBeNull();
});

it.each(["ADMIN", "FLEURISTE", "COURIER"] as const)("laisse %s changer son mot de passe", async (role) => {
  get.mockResolvedValue(user(role));
  open("/change-password");

  expect(await screen.findByText("Contenu")).toBeTruthy();
  expect(replace).not.toHaveBeenCalled();
});
