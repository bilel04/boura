"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface SettingsErrorPageProps {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}

export default function SettingsErrorPage({
  error,
  reset,
}: SettingsErrorPageProps) {
  useEffect(() => {
    console.error("[Settings] Route error:", error);
  }, [error]);

  return (
    <div className="bg-herbier-canvas p-4 sm:p-6">
      <section className="mx-auto max-w-lg space-y-4 rounded-xl border bg-card p-6 text-center">
        <AlertTriangle
          aria-hidden
          className="mx-auto size-6 text-destructive"
        />
        <h1 className="font-heading text-2xl text-primary">
          Chargement impossible
        </h1>
        <p role="alert">Impossible de charger les réglages.</p>
        <Button onClick={reset} className="min-h-11 rounded-full">
          Réessayer
        </Button>
      </section>
    </div>
  );
}
