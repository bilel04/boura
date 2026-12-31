"use client";

import { SessionGate } from "@/components/shared/SessionGate";
import { queryClient } from "@/lib/query-client";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

/** Comme le reste de l'admin, l'aperçu demande une session. */
export function PreviewProviders({ children }: { readonly children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionGate>{children}</SessionGate>
    </QueryClientProvider>
  );
}
