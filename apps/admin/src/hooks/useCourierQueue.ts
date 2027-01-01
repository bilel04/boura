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

/** Un refus de l'API, avec ce que le livreur avait fait : la carte en tire ses consignes. */
export interface Refusal {
  id: string;
  message: string;
  deliveryId?: string;
  reference?: string;
  kind?: CourierAction["kind"];
  collected?: number;
  deliveredTo?: string;
  /** Quand l’API a refusé : la tournée lue avant ne dit pas encore où en est l’arrêt. */
  at?: number;
}

/** Le bilan d'un renvoi après une coupure. */
export interface SyncReport {
  at: string;
  delivered: number;
  failed: number;
  refused: number;
}

const NOTHING = { delivered: 0, failed: 0, refused: 0, departed: 0 };

interface Stored {
  queue: CourierAction[];
  /** Refus de l'API, affichés jusqu'à « J'ai vu ». */
  refusals: Refusal[];
  /** Arrêts annulés que le livreur a vus. */
  seen: string[];
}

const EMPTY: Stored = { queue: [], refusals: [], seen: [] };
const RETRY_MS = 10_000;

/** Un refus ne passera jamais ; le reste (réseau, serveur, session) se réessaie. */
const refused = (error: unknown) =>
  error instanceof ApiError && [400, 404, 409].includes(error.statusCode);

const refusalMessage = (error: ApiError) => error.statusCode === 404
  ? "Cette livraison n’est plus dans votre tournée."
  : error.message;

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
  const [sendingId, setSendingId] = useState<string>();
  const [report, setReport] = useState<SyncReport>();
  // Vrai quand une action a dû attendre : c'est là qu'un bilan se dit
  const [startedWaiting] = useState(() => stored.queue.length > 0);
  const waited = useRef(startedWaiting);
  const tally = useRef({ ...NOTHING });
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
        setSendingId(actionId);
        try {
          const stop = await courierService.send(deliveryId, kind, { actionId, at, deliveredTo, collected, reason, note });
          // L'écran reçoit la réponse avant que l'action quitte la file : rien ne revient en arrière
          onAnswer(action, stop);
          update((current) => ({ ...current, queue: current.queue.filter((item) => item.actionId !== actionId) }));
          tally.current[kind === "deliver" ? "delivered" : kind === "fail" ? "failed" : "departed"] += 1;
          setUnreachable(false);
        } catch (error) {
          if (!refused(error)) {
            waited.current = true;
            setUnreachable(true);
            break;
          }
          // Ce qui suit part quand même : si une somme a été reçue, l'API doit
          // l'apprendre pour prévenir la boutique, même après un départ refusé
          update((current) => ({
            ...current,
            queue: current.queue.filter((item) => item.actionId !== actionId),
            refusals: [...current.refusals, {
              id: actionId, message: refusalMessage(error as ApiError),
              deliveryId, reference: action.reference, kind, collected, deliveredTo, at: Date.now(),
            }],
          }));
          tally.current.refused += 1;
          // Un refus est une réponse : le réseau est revenu
          setUnreachable(false);
          onAnswer(action);
        }
      }
      // Tout est parti : le bilan ne se dit qu'après une attente
      if (!load().queue.length) {
        const { delivered, failed, refused: refusedCount, departed } = tally.current;
        if (waited.current && delivered + failed + refusedCount + departed > 0) {
          setReport({ at: new Date().toISOString(), delivered, failed, refused: refusedCount });
        }
        waited.current = false;
        tally.current = { ...NOTHING };
      }
    } finally {
      sending.current = false;
      setSendingId(undefined);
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
    /** L'action que l'API est en train de recevoir. */
    sendingId,
    report,
    push(action: NewCourierAction) {
      const complete = { ...action, actionId: crypto.randomUUID(), at: new Date().toISOString() };
      if (!window.navigator.onLine) waited.current = true;
      setReport(undefined);
      update((current) => ({ ...current, queue: [...current.queue, complete] }));
      void flush();
    },
    dismissRefusals(ids: string[]) {
      update((current) => ({ ...current, refusals: current.refusals.filter((item) => !ids.includes(item.id)) }));
    },
    dismissCancelled(deliveryId: string) {
      update((current) => ({ ...current, seen: [...current.seen.slice(-50), deliveryId] }));
    },
  };
}
