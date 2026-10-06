"use client";

import { useState } from "react";
import { AlertTriangle, Loader2, RefreshCw, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSettings, useUpdateSettings } from "@/queries/settings";
import type {
  AdminSettings,
  Setting,
  SettingKey,
  SettingSource,
} from "@/types/settings";
import { SettingsSkeleton } from "./SettingsSkeleton";

interface FieldConfig {
  key: SettingKey;
  label: string;
  help: string;
  unit: string;
}

const CATALOGUE_FIELDS: FieldConfig[] = [
  {
    key: "popularityMinOrders",
    label: "Seuil du tri par popularité",
    help: "Nombre de commandes à partir duquel le tri « Popularité » est proposé aux clients. Sous ce seuil, le tri reposerait sur trop peu de commandes. 0 propose toujours le tri.",
    unit: "commandes",
  },
  {
    key: "popularityWindowDays",
    label: "Fenêtre de comptage des commandes",
    help: "Seules les commandes des derniers jours comptent, pour le seuil comme pour le classement.",
    unit: "jours",
  },
  {
    key: "newBadgeDays",
    label: "Durée du badge « Nouveau »",
    help: "Un bouquet porte le badge pendant ce nombre de jours après sa création. 0 désactive le badge.",
    unit: "jours",
  },
];

const LIVRAISON_FIELDS: FieldConfig[] = [
  {
    key: "sameDayCutoffHour",
    label: "Heure limite de commande du jour",
    help: "Passé cette heure (heure de Tunis), plus aucun bouquet n'est annoncé « Livrable aujourd'hui ». 0 ferme la livraison du jour.",
    unit: "h (0 à 23)",
  },
];

const GROUPS: { title: string; fields: FieldConfig[] }[] = [
  { title: "Catalogue", fields: CATALOGUE_FIELDS },
  { title: "Livraison", fields: LIVRAISON_FIELDS },
];

const ALL_FIELDS = GROUPS.flatMap((group) => group.fields);

const SOURCE_LABELS: Record<SettingSource, string> = {
  database: "Valeur enregistrée",
  environment: "Valeur du serveur",
  default: "Valeur par défaut",
};

/** Saisies en cours ; un champ absent affiche la valeur enregistrée. */
type Draft = Partial<Record<SettingKey, string>>;

function without(draft: Draft, keys: SettingKey[]): Draft {
  const next = { ...draft };
  for (const key of keys) delete next[key];
  return next;
}

/** Message d'erreur du champ, ou null s'il est valide. */
function validate(raw: string, setting: Setting): string | null {
  if (raw.trim() === "") return "Valeur requise";
  const value = Number(raw);
  if (!Number.isInteger(value)) return "Entier attendu";
  if (value < setting.min) return `Minimum ${setting.min}`;
  if (value > setting.max) return `Maximum ${setting.max}`;
  return null;
}

function PopularityCount({
  popularity,
}: {
  readonly popularity: AdminSettings["popularity"];
}) {
  const { countedOrders, windowDays, minOrders } = popularity;
  const enabled = countedOrders >= minOrders;
  return (
    <p
      className={`mt-2 rounded-md px-3 py-2 text-xs ${
        enabled ? "bg-teal-50 text-[#277475]" : "bg-amber-50 text-amber-800"
      }`}
    >
      <strong>
        {countedOrders} commande{countedOrders > 1 ? "s" : ""}
      </strong>{" "}
      comptée{countedOrders > 1 ? "s" : ""} sur les {windowDays} derniers jours,
      pour un seuil de {minOrders}.{" "}
      {enabled
        ? "Le tri par popularité est proposé aux clients."
        : "Le tri par popularité n'est pas encore proposé aux clients."}
    </p>
  );
}

export function SettingsView() {
  const { data, isLoading, isError, error, refetch } = useSettings();
  const mutation = useUpdateSettings();
  const [draft, setDraft] = useState<Draft>({});
  const [touched, setTouched] = useState(false);

  if (isLoading) return <SettingsSkeleton />;

  if (isError || !data) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4 text-center">
        <div className="rounded-full bg-red-50 p-4">
          <AlertTriangle className="h-8 w-8 text-red-500" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            Impossible de charger les réglages
          </h2>
          <p className="mt-1 text-sm text-gray-500 max-w-sm">
            {error instanceof Error
              ? error.message
              : "Une erreur est survenue."}
          </p>
        </div>
        <Button
          onClick={() => refetch()}
          className="gap-2 bg-[#277475] hover:bg-[#234d32] text-white"
        >
          <RefreshCw className="h-4 w-4" />
          Réessayer
        </Button>
      </div>
    );
  }

  const byKey = Object.fromEntries(
    data.settings.map((s) => [s.key, s]),
  ) as Record<SettingKey, Setting>;
  // Un refetch ou un « Rétablir » ne touche que les champs sans saisie en cours
  const values = Object.fromEntries(
    ALL_FIELDS.map(({ key }) => [key, draft[key] ?? String(byKey[key].value)]),
  ) as Record<SettingKey, string>;
  const errors = Object.fromEntries(
    ALL_FIELDS.map(({ key }) => [key, validate(values[key], byKey[key])]),
  ) as Record<SettingKey, string | null>;
  const changed = ALL_FIELDS.filter(
    ({ key }) => values[key] !== String(byKey[key].value),
  );
  const hasErrors = Object.values(errors).some(Boolean);
  const apiError = mutation.isError
    ? mutation.error instanceof Error
      ? mutation.error.message
      : "Une erreur est survenue."
    : null;

  function handleChange(key: SettingKey, value: string) {
    mutation.reset();
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function handleSubmit(event: React.SyntheticEvent) {
    event.preventDefault();
    setTouched(true);
    if (hasErrors || changed.length === 0) return;
    const saved = changed.map(({ key }) => key);
    const dto = Object.fromEntries(
      saved.map((key) => [key, Number(values[key])]),
    );
    mutation.mutate(dto, {
      onSuccess: () => {
        setDraft((current) => without(current, saved));
        setTouched(false);
        toast.success("Réglages enregistrés");
      },
    });
  }

  function handleReset(key: SettingKey) {
    mutation.mutate(
      { [key]: null },
      {
        onSuccess: () => {
          setDraft((current) => without(current, [key]));
          toast.success("Valeur rétablie");
        },
      },
    );
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Réglages</h1>
        <p className="mt-1 text-sm text-gray-500">
          Les changements s&apos;appliquent dès l&apos;actualisation du site,
          sans redéploiement.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border bg-white p-6 space-y-6"
        noValidate
      >
        {GROUPS.map((group) => (
          <section key={group.title} className="space-y-6">
            <h2 className="text-base font-semibold text-[#277475]">
              {group.title}
            </h2>

            {group.fields.map(({ key, label, help, unit }) => {
              const setting = byKey[key];
              const fieldError =
                touched || values[key] !== String(setting.value)
                  ? errors[key]
                  : null;
              const canReset = setting.source === "database";
              return (
                <div key={key} className="space-y-1.5">
                  <Label htmlFor={key}>{label}</Label>
                  <p className="text-xs text-gray-500">{help}</p>
                  <div className="flex items-center gap-2">
                    <Input
                      id={key}
                      type="number"
                      inputMode="numeric"
                      min={setting.min}
                      max={setting.max}
                      step={1}
                      value={values[key]}
                      onChange={(e) => handleChange(key, e.target.value)}
                      aria-invalid={Boolean(fieldError)}
                      aria-describedby={fieldError ? `${key}-error` : undefined}
                      className="w-28"
                    />
                    <span className="text-sm text-gray-500">{unit}</span>
                  </div>
                  {fieldError ? (
                    <p id={`${key}-error`} className="text-xs text-red-600">
                      {fieldError}
                    </p>
                  ) : (
                    <p className="flex items-center gap-2 text-xs text-gray-400">
                      {SOURCE_LABELS[setting.source]}
                      {canReset && (
                        <button
                          type="button"
                          onClick={() => handleReset(key)}
                          disabled={mutation.isPending}
                          className="inline-flex items-center gap-1 text-[#277475] hover:underline disabled:opacity-50"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Rétablir ({setting.fallbackValue} {unit})
                        </button>
                      )}
                    </p>
                  )}
                  {key === "popularityMinOrders" && (
                    <PopularityCount popularity={data.popularity} />
                  )}
                </div>
              );
            })}
          </section>
        ))}

        {apiError && (
          <p role="alert" className="text-sm text-red-600">
            {apiError}
          </p>
        )}

        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={
              mutation.isPending ||
              changed.length === 0 ||
              (touched && hasErrors)
            }
            className="gap-2 bg-[#277475] hover:bg-[#234d32] text-white"
          >
            {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Enregistrer
          </Button>
        </div>
      </form>
    </div>
  );
}
