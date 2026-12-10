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
import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

type ContinueNavigation = () => void;

const SettingsNavigationContext = createContext<{
  dirty: { current: boolean };
  confirmLeave: (navigate: ContinueNavigation) => boolean;
} | null>(null);

export function SettingsNavigationProvider({
  children,
}: {
  children: ReactNode;
}) {
  const dirty = useRef(false);
  const [destination, setDestination] = useState<ContinueNavigation | null>(
    null,
  );

  function confirmLeave(navigate: ContinueNavigation) {
    if (!dirty.current) return false;
    setDestination(() => navigate);
    return true;
  }

  return (
    <SettingsNavigationContext.Provider value={{ dirty, confirmLeave }}>
      {children}
      <AlertDialog
        open={destination !== null}
        onOpenChange={(open) => {
          if (!open) setDestination(null);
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
              onClick={() => {
                dirty.current = false;
                destination?.();
              }}
            >
              Quitter
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SettingsNavigationContext.Provider>
  );
}

export function useSettingsNavigation() {
  return useContext(SettingsNavigationContext)?.confirmLeave;
}

export function useUnsavedSettings(isDirty: boolean) {
  const dirty = useContext(SettingsNavigationContext)?.dirty;
  useEffect(() => {
    if (!isDirty) return;
    if (dirty) dirty.current = true;

    function beforeUnload(event: BeforeUnloadEvent) {
      if (dirty?.current) event.preventDefault();
    }

    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      if (dirty) dirty.current = false;
      window.removeEventListener("beforeunload", beforeUnload);
    };
  }, [isDirty, dirty]);
}
