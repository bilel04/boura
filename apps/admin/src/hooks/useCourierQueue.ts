import { ApiError } from "@/lib/api/axios";
import { courierService } from "@/services/tours";
import type { CourierStop } from "@/types";
import { useCallback, useEffect, useRef, useState } from "react";

/** Une action du livreur : gardée sur le téléphone tant que l'API n'a pas répondu. */
export interface CourierAction {
  /** La même à chaque envoi : l'API ne la compte qu'une fois. */
  actionId: string;
  deliveryId: string;
  /** La référence courte de la commande, pour les messages. */
  reference: string;
  kind: "depart" | "deliver" | "fail";
  at: string;
  deliveredTo?: string;
  collected?: number;
  reason?: string;
  note?: string;
}

export type NewCourierAction = Omit<CourierAction, "actionId" | "at">;

interface Stored {
  queue: CourierAction[];
  /** Refus de l'API, affichés jusqu'à « J'ai vu ». */
  refusals: { id: string; message: string }[];
  /** Arrêts annulés que le livreur a vus. */
  seen: string[];
}

const EMPTY: Stored = { queue: [], refusals: [], seen: [] };
const RETRY_MS = 10_000;

const DESCRIPTIONS = { depart: "le départ", deliver: "la remise", fail: "l’absence" };
export const describeAction = (action: CourierAction) =>
  `${DESCRIPTIONS[action.kind]} de la n° ${action.reference}`;

/** Un refus ne passera jamais ; le reste (réseau, serveur, session) se réessaie. */
const refused = (error: unknown) =>
  error instanceof ApiError && [400, 404, 409].includes(error.statusCode);

function refusalMessage(action: CourierAction, error: ApiError) {
  const reason = error.statusCode === 404
    ? "Cette livraison n’est plus dans votre tournée. Appelez la boutique, surtout si vous avez encaissé."
    : error.message;
  return `Refusé : ${describeAction(action)}. ${reason}`;
}

function read(key: string): Stored | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? { ...EMPTY, ...(JSON.parse(raw) as Partial<Stored>) } : EMPTY;
  } catch {
    return null;
  }
}

/**
 * La file des actions d'un livreur. Elle survit au rechargement et à une coupure :
 * le téléphone la garde, et la renvoie dans l'ordre dès que l'API répond.
 */
export function useCourierQueue(userId: string, onAnswer: (action: CourierAction, stop?: CourierStop) => void) {
  const key = `boura.tour.${userId}`;
  const [stored, setStored] = useState<Stored>(() => read(key) ?? EMPTY);
  // Sans stockage (navigation privée saturée), la mémoire de l'écran tient lieu de file
  const memory = useRef(stored);
  const unwritable = useRef(false);
  const sending = useRef(false);
  const [unreachable, setUnreachable] = useState(false);
  const [online, setOnline] = useState(() => window.navigator.onLine);

  // Relu à chaque fois : un autre onglet a pu envoyer ou ajouter
  const load = useCallback(() => (unwritable.current ? null : read(key)) ?? memory.current, [key]);

  const update = useCallback((change: (current: Stored) => Stored) => {
    const next = change(load());
    memory.current = next;
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
      unwritable.current = false;
    } catch {
      // La file reste en mémoire
      unwritable.current = true;
    }
    setStored(next);
  }, [key, load]);

  const flush = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    try {
      for (;;) {
        const action = load().queue[0];
        if (!action) break;
        const { actionId, deliveryId, kind, at, deliveredTo, collected, reason, note } = action;
        try {
          const stop = await courierService.send(deliveryId, kind, { actionId, at, deliveredTo, collected, reason, note });
          // L'écran reçoit la réponse avant que l'action quitte la file : rien ne revient en arrière
          onAnswer(action, stop);
          update((current) => ({ ...current, queue: current.queue.filter((item) => item.actionId !== actionId) }));
          setUnreachable(false);
        } catch (error) {
          if (!refused(error)) {
            setUnreachable(true);
            break;
          }
          update((current) => ({
            ...current,
            // Ce qui suivait sur le même arrêt n'a plus de sens ; ce qui était encaissé se dit
            queue: current.queue.filter((item) => item.deliveryId !== deliveryId),
            refusals: [
              ...current.refusals,
              ...current.queue
                .filter((item) => item.deliveryId === deliveryId
                  && (item.actionId === actionId || item.kind === "deliver"))
                .map((item) => ({ id: item.actionId, message: refusalMessage(item, error as ApiError) })),
            ],
          }));
          onAnswer(action);
        }
      }
    } finally {
      sending.current = false;
    }
  }, [load, update, onAnswer]);

  useEffect(() => {
    const retry = () => {
      setOnline(window.navigator.onLine);
      void flush();
    };
    const other = (event: StorageEvent) => {
      if (event.key === key) setStored(read(key) ?? EMPTY);
    };
    const offline = () => setOnline(false);
    retry();
    const timer = setInterval(retry, RETRY_MS);
    window.addEventListener("online", retry);
    window.addEventListener("offline", offline);
    window.addEventListener("storage", other);
    document.addEventListener("visibilitychange", retry);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", retry);
      window.removeEventListener("offline", offline);
      window.removeEventListener("storage", other);
      document.removeEventListener("visibilitychange", retry);
    };
  }, [key, flush]);

  return {
    ...stored,
    offline: !online || unreachable,
    push(action: NewCourierAction) {
      const complete = { ...action, actionId: crypto.randomUUID(), at: new Date().toISOString() };
      update((current) => ({ ...current, queue: [...current.queue, complete] }));
      void flush();
    },
    dismissRefusal(id: string) {
      update((current) => ({ ...current, refusals: current.refusals.filter((item) => item.id !== id) }));
    },
    dismissCancelled(deliveryId: string) {
      update((current) => ({ ...current, seen: [...current.seen.slice(-50), deliveryId] }));
    },
  };
}
