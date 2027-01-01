import { describe, expect, it } from "vitest";
import { nearestShade, shadeDistance } from "./shade";

const color = (id: string, hex: string, isActive = true) => ({ id, hex, isActive });
const powder = color("poudre", "#E8B4BC");
const old = color("ancien", "#DCAAB2");
const fuchsia = color("fuchsia", "#C2185B");
const white = color("blanc", "#FFFFFF");

describe("teintes voisines", () => {
  it("rapproche deux roses proches, pas un fuchsia ni un blanc", () => {
    expect(shadeDistance(powder.hex, powder.hex)).toBe(0);
    expect(nearestShade(powder, [powder, old, fuchsia, white])).toBe(old);
    expect(nearestShade(fuchsia, [powder, old, fuchsia, white])).toBeUndefined();
    expect(nearestShade(white, [powder, old, fuchsia, white])).toBeUndefined();
  });

  it("ne compare qu'aux couleurs actives", () => {
    expect(nearestShade(powder, [powder, { ...old, isActive: false }])).toBeUndefined();
  });
});
