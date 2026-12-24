"use client";

import { useEffect } from "react";
import { LoadError } from "@/components/shared/LoadState";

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
      <div className="mx-auto max-w-lg">
        <LoadError title="Impossible de charger les réglages" onRetry={reset} />
      </div>
    </div>
  );
}
