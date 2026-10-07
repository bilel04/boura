"use client";

import { useState } from "react";
import {
  Loader2,
  Palette,
  Pencil,
  Plus,
  Power,
  PowerOff,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  useActivateColor,
  useColors,
  useDeactivateColor,
} from "@/queries/colors";
import type { Color } from "@/types/color";
import { ColorDrawer } from "./ColorDrawer";

export function ColorsView() {
  const { data, isLoading } = useColors();
  const deactivateMutation = useDeactivateColor();
  const activateMutation = useActivateColor();

  const [drawer, setDrawer] = useState<{ color: Color | null } | null>(null);
  const [confirmDeactivate, setConfirmDeactivate] = useState<Color | null>(
    null,
  );
  const [confirmActivate, setConfirmActivate] = useState<Color | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const colors = data ?? [];

  // L'API refuse (409) tant qu'un bouquet porte la couleur : son message
  // dit combien, on l'affiche tel quel.
  function handleConfirmDeactivate() {
    if (!confirmDeactivate) return;
    deactivateMutation.mutate(confirmDeactivate.id, {
      onSuccess: () => {
        toast.success(`"${confirmDeactivate.name}" désactivée avec succès`);
        setConfirmDeactivate(null);
      },
      onError: (err) => {
        setConfirmDeactivate(null);
        setErrorMessage(err.message || "Erreur lors de la désactivation");
      },
    });
  }

  function handleConfirmActivate() {
    if (!confirmActivate) return;
    activateMutation.mutate(confirmActivate.id, {
      onSuccess: () => {
        toast.success(`"${confirmActivate.name}" activée avec succès`);
        setConfirmActivate(null);
      },
      onError: (err) => {
        toast.error(err.message || "Erreur lors de l'activation");
        setConfirmActivate(null);
      },
    });
  }

  function renderContent() {
    if (isLoading) {
      return (
        <div className="rounded-xl border bg-white overflow-hidden">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="flex items-center gap-4 px-5 py-4 border-b last:border-0"
            >
              <div className="h-10 w-10 rounded-full bg-gray-100 animate-pulse" />
              <div className="h-4 w-40 rounded bg-gray-100 animate-pulse" />
            </div>
          ))}
        </div>
      );
    }

    if (colors.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center py-24 gap-4 text-center">
          <div className="rounded-full bg-gray-100 p-4">
            <Palette className="h-8 w-8 text-gray-400" />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-700">
              Aucune couleur pour l&apos;instant
            </p>
            <p className="mt-1 text-xs text-gray-400">
              Créez votre première couleur en cliquant sur « Nouvelle couleur ».
            </p>
          </div>
        </div>
      );
    }

    return (
      <div className="rounded-xl border bg-white overflow-hidden">
        <div className="hidden sm:flex items-center gap-4 px-5 py-3 border-b bg-gray-50">
          <div className="w-10 flex-shrink-0" />
          <span className="flex-1 text-xs font-semibold uppercase tracking-wider text-gray-400">
            Couleur
          </span>
          <span className="w-24 text-xs font-semibold uppercase tracking-wider text-gray-400">
            Code
          </span>
          <span className="w-28 text-xs font-semibold uppercase tracking-wider text-gray-400">
            Bouquets
          </span>
          <span className="w-16 text-xs font-semibold uppercase tracking-wider text-gray-400">
            Statut
          </span>
          <span className="w-20" />
        </div>

        {colors.map((color, index) => {
          const isBusy =
            (deactivateMutation.isPending &&
              confirmDeactivate?.id === color.id) ||
            (activateMutation.isPending && confirmActivate?.id === color.id);

          return (
            <div
              key={color.id}
              className="flex items-center gap-4 px-5 py-4 border-b last:border-0 animate-fade-in-up hover:bg-gray-50 transition-colors"
              style={{ animationDelay: `${index * 30}ms` }}
            >
              <span
                className="h-10 w-10 flex-shrink-0 rounded-full border border-gray-200"
                style={{ backgroundColor: color.hex }}
                aria-hidden
              />

              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-900 truncate">
                  {color.name}
                </p>
                <p className="text-xs text-gray-400 truncate">{color.slug}</p>
              </div>

              <span className="hidden sm:block w-24 font-mono text-xs text-gray-500">
                {color.hex}
              </span>

              <span className="hidden sm:inline-flex w-28 items-center">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-teal-50 text-teal-700 border border-teal-100">
                  <span className="h-1.5 w-1.5 rounded-full bg-teal-500 inline-block" />
                  {color.bouquetCount} bouquet
                  {color.bouquetCount === 1 ? "" : "s"}
                </span>
              </span>

              <span className="hidden sm:inline-flex w-16">
                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${
                    color.isActive
                      ? "bg-green-50 text-green-700"
                      : "bg-gray-100 text-gray-500"
                  }`}
                >
                  {color.isActive ? "Actif" : "Inactif"}
                </span>
              </span>

              <div className="flex items-center gap-1 flex-shrink-0 sm:w-20">
                <button
                  type="button"
                  onClick={() => setDrawer({ color })}
                  className="cursor-pointer p-2 rounded-md text-gray-400 hover:text-[#277475] hover:bg-teal-50 transition-colors"
                  title="Modifier la couleur"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                {color.isActive ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDeactivate(color)}
                    disabled={isBusy}
                    className="cursor-pointer p-2 rounded-md text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Désactiver la couleur"
                  >
                    {isBusy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <PowerOff className="h-4 w-4" />
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmActivate(color)}
                    disabled={isBusy}
                    className="cursor-pointer p-2 rounded-md text-gray-400 hover:text-green-600 hover:bg-green-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Activer la couleur"
                  >
                    {isBusy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Power className="h-4 w-4" />
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Couleurs</h1>
          <p className="mt-1 text-sm text-gray-500">
            Gérez les couleurs proposées pour les bouquets et le filtre du site.
          </p>
        </div>
        <div>
          <Button
            onClick={() => setDrawer({ color: null })}
            className="bg-[var(--primary-container)] hover:bg-[var(--primary)] text-white gap-2 md:w-auto"
          >
            <Plus className="h-4 w-4" />
            Nouvelle couleur
          </Button>
        </div>

        {!isLoading && colors.length > 0 && (
          <p className="text-xs text-gray-400">
            {colors.length} couleur{colors.length > 1 ? "s" : ""}
          </p>
        )}

        {renderContent()}
      </div>

      <ColorDrawer
        open={drawer !== null}
        color={drawer?.color ?? null}
        onClose={() => setDrawer(null)}
      />

      {/* Dialog — désactivation impossible */}
      <AlertDialog
        open={Boolean(errorMessage)}
        onOpenChange={(open) => {
          if (!open) setErrorMessage(null);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-red-50">
              <PowerOff className="text-red-500" />
            </AlertDialogMedia>
            <AlertDialogTitle>Désactivation impossible</AlertDialogTitle>
            <AlertDialogDescription>{errorMessage}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => setErrorMessage(null)}
            >
              Compris
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog — confirmation désactivation */}
      <AlertDialog
        open={Boolean(confirmDeactivate)}
        onOpenChange={(open) => {
          if (!open && !deactivateMutation.isPending)
            setConfirmDeactivate(null);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-orange-50">
              <PowerOff className="text-orange-500" />
            </AlertDialogMedia>
            <AlertDialogTitle>
              Désactiver &ldquo;{confirmDeactivate?.name}&rdquo; ?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Cette couleur ne sera plus proposée sur les bouquets ni dans le
              filtre du site. Vous pourrez la réactiver à tout moment.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmDeactivate(null)}
              disabled={deactivateMutation.isPending}
            >
              Annuler
            </Button>
            <Button
              onClick={handleConfirmDeactivate}
              disabled={deactivateMutation.isPending}
              className="gap-2 bg-red-600 hover:bg-red-700 text-white"
            >
              {deactivateMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              Désactiver
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog — confirmation activation */}
      <AlertDialog
        open={Boolean(confirmActivate)}
        onOpenChange={(open) => {
          if (!open && !activateMutation.isPending) setConfirmActivate(null);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-green-50">
              <Power className="text-green-600" />
            </AlertDialogMedia>
            <AlertDialogTitle>
              Activer &ldquo;{confirmActivate?.name}&rdquo; ?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Cette couleur pourra de nouveau être choisie pour les bouquets.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmActivate(null)}
              disabled={activateMutation.isPending}
            >
              Annuler
            </Button>
            <Button
              onClick={handleConfirmActivate}
              disabled={activateMutation.isPending}
              className="gap-2 bg-green-600 hover:bg-green-700 text-white"
            >
              {activateMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              Activer
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
