import type { TourOrder, Tours } from "@/types";
import { formatPrice } from "./format";

/** Ce que l'admin a changé sur un créneau et pas encore enregistré. */
export interface Draft {
  courierId?: string;
  /** Cochées pour entrer dans la tournée. */
  added: string[];
  removed: string[];
  sequence: string[];
  /** Ce qui était affiché au premier changement : pour dire ce qui a bougé ailleurs. */
  base?: { courierId: string; ids: string[]; orders: Record<string, TourOrder> };
  /** Ajoutées ailleurs, et gardées par l'admin. */
  foreign?: string[];
  reviewed?: boolean;
}

export const UNTOUCHED: Draft = { added: [], removed: [], sequence: [] };

export const changed = (draft: Draft) => draft.added.length + draft.removed.length + draft.sequence.length > 0;

export const titleOf = (order: TourOrder) =>
  [`n° ${order.orderNumber.split("-").at(-1)}`, order.zone].filter(Boolean).join(" · ");

/** Ce que le livreur aura à encaisser : un cadeau pas réglé ne se paie pas à la porte. */
export const collectible = (order: TourOrder) => (order.isGift ? 0 : Math.round(order.amountDue * 100));

export interface TourChange {
  id: string;
  /** `taken` : cochée ici et prise ailleurs ; `left` : sortie de la tournée ; `joined` : entrée dans la tournée. */
  kind: "taken" | "left" | "joined";
  title: string;
  text: string;
}

export function tourChanges({ draft, orders, slotStart, courierId, courierName, previous, free }: {
  readonly draft: Draft;
  /** Toutes les commandes du jour, tous créneaux confondus. */
  readonly orders: Tours["orders"];
  readonly slotStart: string | null;
  readonly courierId: string | undefined;
  readonly courierName: string;
  /** Les arrêts pas encore partis de ce livreur, tels que l'API les donne. */
  readonly previous: string[];
  readonly free: string[];
}): TourChange[] {
  const base = draft.base;
  if (!base || base.courierId !== courierId) return [];
  const find = (id: string) => orders.find((order) => order.id === id);

  /** Où la commande est passée, et si elle reste à encaisser par ce livreur. */
  function whereabouts(id: string): { text: string; kept?: boolean } {
    const order = find(id);
    if (!order) return { text: "Annulée ou déplacée ailleurs." };
    const delivery = order.delivery;
    if (order.status === "DELIVERED") return { text: "Déjà livrée." };
    if ((order.slotStart ?? null) !== slotStart) return { text: "Déplacée sur un autre créneau." };
    if (delivery?.status === "FAILED") return { text: "Non remise : à replanifier." };
    if (delivery && delivery.courierId !== courierId) return { text: `Affectée à ${delivery.courierName} sur un autre appareil.` };
    if (delivery?.status === "OUT") return { text: `${courierName} est déjà parti avec.`, kept: true };
    return { text: `Retirée de la tournée de ${courierName} sur un autre appareil.` };
  }

  function gone(id: string, kind: "taken" | "left"): TourChange {
    const order = find(id) ?? base!.orders[id];
    const where = whereabouts(id);
    const amount = order ? collectible(order) : 0;
    const out = where.kept ? ""
      : ` Elle sort de ${kind === "taken" ? "votre sélection" : "la tournée"}${amount ? ` : − ${formatPrice(amount / 100)}` : ""}.`;
    return { id, kind, title: order ? titleOf(order) : "Une commande", text: where.text + out };
  }

  const taken = draft.added
    // Arrivée chez le même livreur : les deux appareils sont d'accord
    .filter((id) => !free.includes(id) && !previous.includes(id))
    .map((id) => gone(id, "taken"));
  const left = base.ids
    // Retirée ici et libre ailleurs : c'était déjà le choix de l'admin
    .filter((id) => !previous.includes(id) && !(draft.removed.includes(id) && free.includes(id)))
    .map((id) => gone(id, "left"));
  const joined = previous
    .filter((id) => !base.ids.includes(id) && !draft.added.includes(id))
    .map((id): TourChange => {
      const order = find(id)!;
      const amount = collectible(order);
      return {
        id, kind: "joined", title: titleOf(order),
        text: `Ajoutée à ${courierName} sur un autre appareil : ${amount ? `+ ${formatPrice(amount / 100)} à collecter` : "rien à collecter"}.`,
      };
    });
  return [...taken, ...left, ...joined];
}

/**
 * Un retrait fait aussi ailleurs n'est plus à faire : l'oublier, pour qu'un nouvel
 * ajout là-bas soit montré au lieu d'être défait sans un mot.
 */
export function settle(draft: Draft, previous: string[], free: string[]): Draft {
  const done = draft.removed.filter((id) => !previous.includes(id) && free.includes(id));
  if (!done.length) return draft;
  const without = (ids: string[]) => ids.filter((id) => !done.includes(id));
  return { ...draft, removed: without(draft.removed), base: draft.base && { ...draft.base, ids: without(draft.base.ids) } };
}

/** L'arrêt revu : la tournée repart de ce que l'admin vient de voir. */
export function review(draft: Draft, change: TourChange, keep = true): Draft {
  const without = (ids: string[]) => ids.filter((id) => id !== change.id);
  const base = draft.base!;
  const next: Draft = { ...draft, reviewed: true };
  if (change.kind === "taken") return { ...next, added: without(draft.added), sequence: without(draft.sequence) };
  if (change.kind === "left") {
    return {
      ...next, removed: without(draft.removed), sequence: without(draft.sequence),
      base: { ...base, ids: without(base.ids) },
    };
  }
  return {
    ...next, base: { ...base, ids: [...base.ids, change.id] },
    // « Garder » défait aussi un retrait fait ici
    removed: keep ? without(draft.removed) : [...without(draft.removed), change.id],
    foreign: keep ? [...(draft.foreign ?? []), change.id] : draft.foreign,
  };
}
