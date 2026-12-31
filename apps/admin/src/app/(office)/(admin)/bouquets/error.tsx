"use client";

import { Header } from "@/components/shared/Header/Header";
import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BouquetsErrorPageProps {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}

export default function BouquetsErrorPage({
  error,
  reset,
}: BouquetsErrorPageProps) {
  useEffect(() => {
    console.error("[Bouquets] Route error:", error);
  }, [error]);

  return (
    <>
      <Header title="Bouquets" />
      <main className="bg-herbier-canvas px-4 pt-2 sm:px-6">
        <div className="flex flex-col items-center justify-center py-24 gap-4 text-center">
          <div className="rounded-full bg-red-50 p-4">
            <AlertTriangle className="h-8 w-8 text-red-500" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Impossible de charger les bouquets
            </h2>
            <p className="mt-1 text-sm text-gray-500 max-w-sm">
              Une erreur est survenue lors du chargement des données.
              {error.digest && (
                <span className="block mt-1 text-xs text-gray-400">
                  Référence : {error.digest}
                </span>
              )}
            </p>
          </div>
          <Button
            onClick={reset}
            className="gap-2 bg-[#277475] hover:bg-[#234d32] text-white"
          >
            <RefreshCw className="h-4 w-4" />
            Réessayer
          </Button>
        </div>
      </main>
    </>
  );
}
