"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { UnsavedChangesDialog } from "@/components/shared/UnsavedChangesDialog";
import { protectBack, releaseBack } from "@/lib/history-guard";
import { stopUnloadWarning, warnOnUnload } from "@/lib/unload-warning";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";

/**
 * Garde commune des saisies non enregistrées : les Réglages et les fenêtres
 * de saisie s'y inscrivent, les menus et notifications la consultent.
 */
type Proceed = () => void;
type Kind = "settings" | "form" | "page" | "uncertain" | "pageUncertain" | "slots";

interface Guard {
  kind: () => Kind;
  pending?: () => string | undefined;
  /** Pendant un enregistrement, on ne quitte pas. */
  busy?: () => boolean;
  /** Ferme la fenêtre de saisie ; absent pour les Réglages. */
  close?: () => void;
  /** Un écran entier : il reste là, à protéger, si le départ échoue. */
  stays?: boolean;
  /** Où remettre le focus si aucun champ n'était actif. */
  fallback?: () => void;
}

const FIELDS =
  "input, textarea, select, [role=combobox], [role=switch], [aria-pressed]";

const GuardContext = createContext<{
  register: (guard: Guard) => () => void;
  ask: (proceed: Proceed) => boolean;
  confirmLeave: (navigate: Proceed) => boolean;
} | null>(null);

export function SettingsNavigationProvider({
  children,
}: {
  children: ReactNode;
}) {
  const guard = useRef<Guard | null>(null);
  const field = useRef<HTMLElement | null>(null);
  const left = useRef(false);
  const asking = useRef(false);
  const [question, setQuestion] = useState<{
    kind: Kind;
    open: boolean;
    proceed: Proceed;
    pending?: string;
  } | null>(null);

  useEffect(() => {
    function remember(event: FocusEvent) {
      const target = event.target as HTMLElement;
      if (target.matches?.(FIELDS)) field.current = target;
    }
    document.addEventListener("focusin", remember);
    return () => document.removeEventListener("focusin", remember);
  }, []);

  const [api] = useState(() => {
    function ask(proceed: Proceed) {
      const current = guard.current;
      if (!current) return false;
      // Une seule question à la fois
      if (current.busy?.() || asking.current) return true;
      asking.current = true;
      left.current = false;
      const active = document.activeElement as HTMLElement | null;
      if (active?.matches(FIELDS)) field.current = active;
      setQuestion({ kind: current.kind(), open: true, proceed, pending: current.pending?.() });
      return true;
    }
    return {
      ask,
      register(next: Guard) {
        guard.current = next;
        return () => {
          if (guard.current === next) guard.current = null;
        };
      },
      confirmLeave(navigate: Proceed) {
        const close = guard.current?.close;
        return ask(
          close
            ? () => {
                close();
                void releaseBack().then(navigate);
              }
            : navigate,
        );
      },
    };
  });

  function stay() {
    asking.current = false;
    setQuestion((current) => current && { ...current, open: false });
  }

  function leave() {
    const proceed = question?.proceed;
    left.current = true;
    stay();
    const current = guard.current;
    guard.current = null;
    proceed?.();
    // Une page reste protégée si le départ échoue (déconnexion sans réponse)
    if (current && (!current.close || current.stays)) guard.current = current;
  }

  function restoreFocus(event: Event) {
    event.preventDefault();
    if (left.current) return;
    if (field.current?.isConnected) field.current.focus();
    else guard.current?.fallback?.();
  }

  const settings = question?.kind === "settings";

  return (
    <GuardContext.Provider value={api}>
      {children}
      <AlertDialog
        open={settings && question.open}
        onOpenChange={(open) => {
          if (!open) stay();
        }}
      >
        <AlertDialogContent>
          <AlertDialogTitle>Quitter sans enregistrer ?</AlertDialogTitle>
          <AlertDialogDescription>
            Les modifications seront perdues.
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11 rounded-full">
              Garder
            </AlertDialogCancel>
            <AlertDialogAction
              className="min-h-11 rounded-full"
              onClick={leave}
            >
              Quitter
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <UnsavedChangesDialog
        kind={question && question.kind !== "settings" ? question.kind : "form"}
        open={Boolean(question && !settings && question.open)}
        onStay={stay}
        onLeave={leave}
        onCloseAutoFocus={restoreFocus}
        pending={question?.pending}
      />
    </GuardContext.Provider>
  );
}

export function useSettingsNavigation() {
  return useContext(GuardContext)?.confirmLeave;
}

export function useUnsavedSettings(isDirty: boolean) {
  const register = useContext(GuardContext)?.register;
  useEffect(() => {
    if (!isDirty) return;
    const unregister = register?.({ kind: () => "settings" });
    warnOnUnload();
    return () => {
      unregister?.();
      stopUnloadWarning();
    };
  }, [isDirty, register]);
}

interface UnsavedForm {
  readonly dirty: boolean;
  readonly uncertain?: boolean;
  /** La saisie occupe un écran entier, pas une fenêtre. */
  readonly page?: boolean;
  /** Écran des créneaux : ce qui attend, nommé dans la question. */
  readonly pending?: string;
  readonly busy: RefObject<boolean>;
  readonly close: () => void;
  readonly title: RefObject<HTMLElement | null>;
}

/**
 * Protège une fenêtre de saisie. Toutes ses sorties passent par la fonction
 * rendue : elle agit aussitôt si rien n'a changé, sinon elle demande d'abord.
 */
export function useUnsavedForm({
  dirty,
  uncertain,
  page,
  pending,
  busy,
  close,
  title,
}: UnsavedForm) {
  const context = useContext(GuardContext);
  const latest = useRef({ uncertain, close, pending });
  useEffect(() => {
    latest.current = { uncertain, close, pending };
  });

  const register = context?.register;
  const ask = context?.ask;
  useEffect(() => {
    if (!dirty || !register || !ask) return;
    const closeWindow = () => latest.current.close();
    const unregister = register({
      pending: () => latest.current.pending,
      kind: () => {
        if (latest.current.pending) return "slots";
        if (page) return latest.current.uncertain ? "pageUncertain" : "page";
        return latest.current.uncertain ? "uncertain" : "form";
      },
      stays: page,
      busy: () => busy.current,
      close: closeWindow,
      fallback: () => title.current?.focus(),
    });
    const arm = () =>
      protectBack(() =>
        ask(() => {
          closeWindow();
          // Après une création sans réponse, la fenêtre fermée laisse sur la liste
          if (page || !latest.current.uncertain) {
            void releaseBack().then(() => window.history.back());
          }
        }),
      );
    arm();
    // Un départ qui échoue (déconnexion sans réponse) a pu retirer la garde du « Retour »
    if (page) document.addEventListener("pointerdown", arm, true);
    warnOnUnload();
    return () => {
      document.removeEventListener("pointerdown", arm, true);
      unregister();
      void releaseBack();
      stopUnloadWarning();
    };
  }, [dirty, register, ask, busy, title, page]);

  return function requestClose() {
    if (busy.current) return;
    if (!ask?.(() => latest.current.close())) latest.current.close();
  };
}
