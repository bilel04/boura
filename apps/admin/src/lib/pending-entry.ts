/**
 * Une vente ou une réservation envoyée sans réponse. Gardée en mémoire seulement :
 * ni le nom ni le téléphone du client ne restent sur l'appareil.
 */
import { useSyncExternalStore } from "react";
import { ApiError } from "@/lib/api/axios";

export interface PendingEntry {
  kind: "sale" | "reservation";
  clientRequestId: string;
  sentAt: number;
  name: string;
  phone: string;
  /** Une réservation n'a pas encore de total. */
  total: number | null;
  deposit: boolean;
  /** L'API a confirmé l'enregistrement : la saisie n'a plus à être gardée. */
  saved?: boolean;
}

let entry: PendingEntry | null = null;
let reopen = 0;
let sales = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function setPendingEntry(next: PendingEntry | null) {
  entry = next;
  emit();
}

/** « Reprendre la saisie » : la fenêtre restée en mémoire se rouvre. */
export function resumeEntry() {
  reopen += 1;
  emit();
}

/** Ouvre la vente sur place depuis un autre endroit de l'écran. */
export function requestSale() {
  sales += 1;
  emit();
}

/** La saisie à garder en mémoire, fenêtre fermée. */
export const useKeptEntry = (kind: PendingEntry["kind"]) => {
  const pending = usePendingEntry();
  return pending?.kind === kind && !pending.saved;
};
export const useSaleSignal = () => useSyncExternalStore(subscribe, () => sales, () => 0);
export const usePendingEntry = () => useSyncExternalStore(subscribe, () => entry, () => null);
export const useResumeSignal = () => useSyncExternalStore(subscribe, () => reopen, () => 0);

/** Sans refus clair de l'API, la commande existe peut-être : on ne sait pas. */
export const isUncertain = (error: unknown) =>
  !(error instanceof ApiError) ||
  error.statusCode === 0 ||
  error.statusCode >= 500 ||
  error.statusCode === 408 ||
  error.statusCode === 499;
