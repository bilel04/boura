/**
 * Les fenêtres de vente et de réservation, et les envois restés sans réponse.
 * Gardés en mémoire seulement : ni le nom ni le téléphone du client ne restent
 * sur l'appareil.
 */
import { useSyncExternalStore, type RefObject } from "react";
import { ApiError } from "@/lib/api/axios";

export type EntryKind = "sale" | "reservation";

export interface PendingEntry {
  kind: EntryKind;
  clientRequestId: string;
  sentAt: number;
  name: string;
  phone: string;
  /** Une réservation n'a pas encore de total. */
  total: number | null;
  deposit: boolean;
  /** L'envoi est parti, la réponse est attendue. */
  sending?: boolean;
  /** L'API a confirmé l'enregistrement : la saisie n'a plus à être gardée. */
  saved?: boolean;
}

// Une case par sorte : fermer ou envoyer une réservation ne touche pas à la vente
let entries: Partial<Record<EntryKind, PendingEntry>> = {};
let opened: Partial<Record<EntryKind, boolean>> = {};
const resumes: Record<EntryKind, number> = { sale: 0, reservation: 0 };
/** Le bouton qui a ouvert la fenêtre : le focus y revient. */
export const entryTriggers: Record<EntryKind, RefObject<HTMLButtonElement | null>> = {
  sale: { current: null },
  reservation: { current: null },
};
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function setPendingEntry(next: PendingEntry) {
  entries = { ...entries, [next.kind]: next };
  emit();
}

export function clearPendingEntry(kind: EntryKind) {
  if (!entries[kind]) return;
  entries = { ...entries, [kind]: undefined };
  emit();
}

export function openEntry(kind: EntryKind, trigger: HTMLButtonElement | null = null) {
  entryTriggers[kind].current = trigger;
  opened = { ...opened, [kind]: true };
  emit();
}

export function closeEntry(kind: EntryKind) {
  if (!opened[kind]) return;
  opened = { ...opened, [kind]: false };
  emit();
}

/** « Reprendre la saisie » : la fenêtre restée en mémoire se rouvre. */
export function resumeEntry(kind: EntryKind) {
  resumes[kind] += 1;
  openEntry(kind);
}

/** On quitte l'espace connecté : rien ne doit rester pour le compte suivant. */
export function resetEntries() {
  entries = {};
  opened = {};
  emit();
}

export const usePendingEntry = (kind: EntryKind) =>
  useSyncExternalStore(subscribe, () => entries[kind] ?? null, () => null);
/** La saisie à garder en mémoire, fenêtre fermée. */
export const useKeptEntry = (kind: EntryKind) => {
  const pending = usePendingEntry(kind);
  return Boolean(pending && !pending.saved);
};
export const useEntryOpen = (kind: EntryKind) =>
  useSyncExternalStore(subscribe, () => Boolean(opened[kind]), () => false);
export const useResumeSignal = (kind: EntryKind) =>
  useSyncExternalStore(subscribe, () => resumes[kind], () => 0);

/** Sans refus clair de l'API, la commande existe peut-être : on ne sait pas. */
export const isUncertain = (error: unknown) =>
  !(error instanceof ApiError) ||
  error.statusCode === 0 ||
  error.statusCode >= 500 ||
  error.statusCode === 408 ||
  error.statusCode === 499;
