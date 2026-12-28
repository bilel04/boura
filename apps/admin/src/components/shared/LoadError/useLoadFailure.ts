import { ApiError } from "@/lib/api/axios";
import { useCallback, useState, useSyncExternalStore } from "react";

export type LoadErrorState = "offline" | "unreachable" | "server";

export interface LoadFailure {
  state: LoadErrorState;
  retrying: boolean;
  /** Début de l'identifiant de requête de l'API, pour le support. */
  reference?: string;
  onRetry: () => void;
}

export function errorStateOf(error: unknown, online: boolean): LoadErrorState {
  if (!online) return "offline";
  // Toute réponse de l'API, même un refus, prouve qu'elle est joignable
  return error instanceof ApiError && error.statusCode > 0 ? "server" : "unreachable";
}

interface SessionQuery {
  data: unknown;
  error: Error | null;
  isError: boolean;
  isFetching: boolean;
  refetch: (options: { cancelRefetch: boolean }) => Promise<unknown>;
}

/** Ce qu'il faut afficher quand la session ne peut pas être vérifiée ; `null` sinon. */
export function useLoadFailure({ data, error, isError, isFetching, refetch }: SessionQuery): LoadFailure | null {
  const [busy, setBusy] = useState(false);
  const unverified = data === undefined || isError;

  // `cancelRefetch: false` : une tentative déjà en route sert aussi à ce clic
  const onRetry = useCallback(() => {
    setBusy(true);
    void refetch({ cancelRefetch: false }).finally(() => setBusy(false));
  }, [refetch]);

  // La relance part avant le changement d'état, dans le même rendu : l'écran ne saute pas
  const subscribe = useCallback(
    (notify: () => void) => {
      const back = () => {
        if (unverified) onRetry();
        notify();
      };
      window.addEventListener("online", back);
      window.addEventListener("offline", notify);
      return () => {
        window.removeEventListener("online", back);
        window.removeEventListener("offline", notify);
      };
    },
    [unverified, onRetry],
  );
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);

  // Relancer sans donnée efface l'erreur de la requête : la dernière reste à l'écran
  const [lastError, setLastError] = useState<Error | null>(null);
  if (error && error !== lastError) setLastError(error);
  if (!unverified && lastError) setLastError(null);
  const shownError = error ?? (data === undefined ? lastError : null);

  // Pendant une tentative, l'écran courant reste, sauf si le réseau tombe
  const retrying = busy || isFetching;
  const current = errorStateOf(shownError, online);
  const [kept, setKept] = useState(current);
  const holding = retrying && online;
  if (!holding && kept !== current) setKept(current);

  if (!shownError && (online || data !== undefined)) return null;
  return {
    state: holding ? kept : current,
    retrying,
    reference: shownError instanceof ApiError ? shownError.requestId?.slice(0, 8) : undefined,
    onRetry,
  };
}
