import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Segmented } from "./Segmented";

afterEach(cleanup);

const onChange = vi.fn();
const pressed = () =>
  screen.getAllByRole("button").filter((one) => one.getAttribute("aria-pressed") === "true").map((one) => one.textContent);
const show = (value: boolean | string | null | undefined) =>
  render(
    <Segmented
      label="Disponibilité"
      options={[[undefined, "Toutes"], ["oui", "Disponibles"], ["non", "Indisponibles"]]}
      value={value as string | null | undefined}
      onChange={onChange}
    />,
  );

describe("Segmented", () => {
  it("marque le seul choix actif et rend la valeur choisie", () => {
    show("oui");
    expect(pressed()).toEqual(["Disponibles"]);

    fireEvent.click(screen.getByRole("button", { name: "Indisponibles" }));
    expect(onChange).toHaveBeenLastCalledWith("non");
  });

  it("traite `undefined` comme un choix à part entière", () => {
    show(undefined);
    expect(pressed()).toEqual(["Toutes"]);
  });

  it("n'active rien avec `null`", () => {
    show(null);
    expect(pressed()).toEqual([]);
  });
});
