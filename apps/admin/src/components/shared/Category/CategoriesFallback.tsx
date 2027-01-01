"use client";

import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePathname } from "next/navigation";
import { Header } from "../Header/Header";
import type { FallbackProps } from "react-error-boundary";

export function CategoriesFallback({
  error,
  resetErrorBoundary,
}: FallbackProps) {
  const colors = usePathname() === "/colors";
  const errorMessage =
    error instanceof Error
      ? error.message
      : colors
        ? "Impossible de charger les couleurs."
        : "Impossible de charger les catégories.";

  return (
    <>
      <Header title={colors ? "Couleurs" : "Catégories"} />
      <main className="flex flex-col items-center justify-center py-24 gap-4 text-center">
        <div className="rounded-full bg-red-50 p-4">
          <AlertTriangle className="h-8 w-8 text-red-500" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            Une erreur est survenue
          </h2>
          <p className="mt-1 text-sm text-gray-500 max-w-sm">{errorMessage}</p>
        </div>
        <Button
          onClick={resetErrorBoundary}
          className="gap-2 bg-[#277475] hover:bg-[#234d32] text-white"
        >
          <RefreshCw className="h-4 w-4" />
          Réessayer
        </Button>
      </main>
    </>
  );
}
