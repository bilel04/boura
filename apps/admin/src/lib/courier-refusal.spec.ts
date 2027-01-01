import type { Refusal } from "@/hooks/useCourierQueue";
import type { CourierStop } from "@/types";
import { describe, expect, it } from "vitest";
import { adviceFor, groupRefusals } from "./courier-refusal";

const refusal: Refusal = { id: "r1", message: "Refus de l’API", deliveryId: "d1", reference: "A1D8", kind: "deliver", collected: 38.5 };
const stop = (extra: Partial<CourierStop>) =>
  ({ id: "d1", status: "OUT", cancelled: false, name: "Yasmine", amountDue: 48.5, ...extra }) as CourierStop;

describe("consignes après un refus", () => {
  it("montant en hausse : garder, demander la différence, refaire", () => {
    expect(adviceFor(refusal, stop({}))).toMatchObject({
      redo: true, aside: 3850,
      steps: [
        "Gardez les 38,500 TND à part.",
        "Demandez 10,000 TND de plus à Yasmine, ou appelez la boutique.",
        "Refaites la remise avec le nouveau montant.",
      ],
    });
  });

  it("montant en baisse : rendre la différence", () => {
    expect(adviceFor(refusal, stop({ amountDue: 30 })).steps[0]).toBe("Rendez 8,500 TND à Yasmine, ou appelez la boutique.");
  });

  it("commande annulée : rapporter le bouquet et rendre l’argent", () => {
    const advice = adviceFor(refusal, stop({ cancelled: true, amountDue: 0 }));
    expect(advice.redo).toBe(false);
    expect(advice.steps).toEqual([
      "Ne remettez pas le bouquet : rapportez-le à la boutique.",
      "Rendez les 38,500 TND à Yasmine, ou appelez la boutique.",
    ]);
  });

  it("arrêt repris par la boutique : garder l’argent et appeler", () => {
    expect(adviceFor(refusal, undefined).steps).toEqual(["Gardez les 38,500 TND à part.", "Appelez la boutique avant de continuer."]);
  });

  it("arrêt pas encore parti : l’argent reçu reste à part", () => {
    expect(adviceFor(refusal, stop({ status: "ASSIGNED" })).steps[0]).toBe("Gardez les 38,500 TND à part.");
  });

  it("une absence refusée ensuite ne fait pas oublier l’argent reçu", () => {
    const [group] = groupRefusals([refusal, { ...refusal, id: "r2", kind: "fail", collected: undefined }]);
    expect(group.main.id).toBe("r1");
  });

  it("un seul encadré par arrêt, sur la remise", () => {
    const [group] = groupRefusals([{ ...refusal, id: "r0", kind: "depart" }, refusal]);
    expect(group).toMatchObject({ main: { id: "r1" }, ids: ["r0", "r1"] });
  });
});
