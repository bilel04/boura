import type { Refusal } from "@/hooks/useCourierQueue";
import type { CourierStop } from "@/types";
import { formatPrice } from "./format";

const cents = (amount: number) => Math.round(amount * 100);
const money = (amount: number) => formatPrice(amount / 100);

export interface RefusalAdvice {
  title: string;
  text: string;
  steps: string[];
  /** Le montant a changé : la remise se refait, et la carte reste jusque-là. */
  redo: boolean;
  /** Espèces reçues que rien n'enregistre encore, en centimes. */
  aside: number;
}

/** Ce que le livreur doit faire, selon ce que l'arrêt est devenu. */
export function adviceFor(refusal: Refusal, stop: CourierStop | undefined): RefusalAdvice {
  const number = refusal.reference ? ` · n° ${refusal.reference}` : "";
  const subject = refusal.kind === "depart" ? "Départ refusé" : refusal.kind === "fail" ? "Absence refusée" : "Remise refusée";
  const title = subject + number;
  const got = refusal.kind === "deliver" ? cents(refusal.collected ?? 0) : 0;
  const plain = { title, steps: [] as string[], redo: false, aside: got };

  if (stop?.cancelled) {
    return {
      ...plain, text: "La commande a été annulée. Rien n’est enregistré.",
      steps: [
        "Ne remettez pas le bouquet : rapportez-le à la boutique.",
        ...(got ? [`Rendez les ${money(got)} à ${stop.name}, ou appelez la boutique.`] : []),
      ],
    };
  }
  if (!stop || (stop.status !== "ASSIGNED" && stop.status !== "OUT")) {
    return {
      ...plain, text: refusal.message,
      steps: [...(got ? [`Gardez les ${money(got)} à part.`] : []), "Appelez la boutique avant de continuer."],
    };
  }
  const due = cents(stop.amountDue);
  if (refusal.kind !== "deliver" || stop.status !== "OUT" || due === got) {
    return {
      ...plain, text: refusal.message,
      steps: got ? [`Gardez les ${money(got)} à part.`, "Appelez la boutique avant de continuer."] : [],
    };
  }

  const steps = due > got
    ? [
      ...(got ? [`Gardez les ${money(got)} à part.`] : []),
      `Demandez ${money(due - got)}${got ? " de plus" : ""} à ${stop.name}, ou appelez la boutique.`,
    ]
    : [`Rendez ${money(got - due)} à ${stop.name}, ou appelez la boutique.`, ...(due ? [`Gardez les ${money(due)} à part.`] : [])];
  return {
    title, redo: true, aside: got,
    text: `Le montant à encaisser est passé de ${money(got)} à ${money(due)}. Rien n’est enregistré et la boutique est prévenue.`,
    steps: [...steps, "Refaites la remise avec le nouveau montant."],
  };
}

/** Un seul encadré par arrêt : le refus de la remise passe avant celui du départ. */
export function groupRefusals(refusals: Refusal[]) {
  const groups = new Map<string, Refusal[]>();
  for (const refusal of refusals) {
    const key = refusal.deliveryId ?? refusal.id;
    groups.set(key, [...(groups.get(key) ?? []), refusal]);
  }
  return [...groups.values()].map((group) => ({
    // Celui qui porte de l'argent passe devant : un « Absent » refusé ensuite ne le rend pas
    main: group.findLast((refusal) => refusal.kind === "deliver" && refusal.collected)
      ?? group.findLast((refusal) => refusal.kind !== "depart") ?? group[group.length - 1],
    ids: group.map((refusal) => refusal.id),
  }));
}
