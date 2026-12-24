"use client";

import { Input, Select } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { useId, type ReactNode } from "react";

/** Bords de champ foncés, pour le contraste. */
export const BORDER = "border-subtle";

export function TextField({ label, error, hint, children }: {
  readonly label: string;
  readonly error?: string;
  readonly hint?: string;
  readonly children: (props: { id: string; "aria-invalid": boolean; "aria-describedby"?: string; className: string }) => ReactNode;
}) {
  const id = useId();
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-muted-foreground">{label}</label>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": described, className: BORDER })}
      {hint && <p id={`${id}-hint`} className="mt-1 text-sm text-subtle">{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  );
}

export function ChoiceCard({ name, value, checked, onSelect, title, badge, invalid, children }: {
  readonly name: string;
  readonly value: string;
  readonly checked: boolean;
  readonly onSelect: () => void;
  readonly title: string;
  readonly badge?: string;
  readonly invalid?: boolean;
  readonly children?: ReactNode;
}) {
  return (
    <label className={cn("flex cursor-pointer gap-3 rounded-lg border-[1.5px] bg-surface p-4 has-focus-visible:outline-2 has-focus-visible:outline-brand", checked ? "border-brand" : BORDER)}>
      <input type="radio" name={name} value={value} checked={checked} onChange={onSelect} data-invalid={invalid || undefined} className="mt-1 size-4 accent-brand" />
      <span className="min-w-0">
        <span className="font-semibold">{title}</span>
        {badge && <span className="ml-2 rounded-full bg-soft px-2 py-0.5 text-xs font-medium">{badge}</span>}
        {children && <span className="mt-0.5 block text-sm text-muted-foreground">{children}</span>}
      </span>
    </label>
  );
}

export function Alert({ title, children }: { readonly title: string; readonly children?: ReactNode }) {
  return (
    <div role="alert" className="rounded-lg border-[1.5px] border-red-700 bg-surface p-4">
      <p className="font-semibold text-red-700">{title}</p>
      {children && <div className="mt-1 text-sm">{children}</div>}
    </div>
  );
}

// Les pays d'où l'on commande le plus ; « Autre » laisse saisir l'indicatif
const COUNTRIES = [["TN", "216"], ["FR", "33"], ["BE", "32"], ["CH", "41"], ["DE", "49"], ["IT", "39"], ["GB", "44"], ["CA", "1"]] as const;

/** Un numéro tunisien s'enregistre sans indicatif, les autres avec. */
export function PhoneField({ label, value, onChange, error, name }: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly error?: string;
  readonly name: string;
}) {
  const match = COUNTRIES.find(([, code]) => code !== "216" && value.startsWith(`+${code} `));
  const country = match?.[0] ?? (value.startsWith("+") ? "OTHER" : "TN");
  const national = match ? value.slice(match[1].length + 2) : value;
  const compose = (next: string, number: string) => {
    if (next === "OTHER") return `+${number.replace(/^\+/, "")}`;
    const code = COUNTRIES.find(([id]) => id === next)?.[1];
    const bare = number.replace(/^\+/, "");
    return next === "TN" || !bare ? bare : `+${code} ${bare}`;
  };
  // Un pays choisi avant la saisie doit rester choisi
  const shown = value.endsWith(" ") && match ? value.slice(match[1].length + 2) : national;

  return (
    <TextField label={label} error={error}>
      {(props) => (
        <div className="flex gap-2">
          <Select
            aria-label={`${label} : pays`}
            className={cn(BORDER, "w-28 shrink-0")}
            value={country}
            onChange={(event) => {
              const next = event.target.value;
              const code = COUNTRIES.find(([id]) => id === next)?.[1];
              onChange(next === "TN" ? shown.replace(/^\+/, "") : next === "OTHER" ? "+" : `+${code} ${shown.replace(/^\+/, "")}`);
            }}
          >
            {COUNTRIES.map(([id, code]) => <option key={id} value={id}>{id} +{code}</option>)}
            <option value="OTHER">Autre</option>
          </Select>
          <Input
            {...props}
            name={name}
            type="tel"
            autoComplete="tel"
            value={shown}
            onChange={(event) => {
              const typed = event.target.value;
              // Un numéro complet collé avec son indicatif est pris tel quel
              onChange(typed.startsWith("+") ? typed : compose(country, typed));
            }}
          />
        </div>
      )}
    </TextField>
  );
}

export const STEP_TITLES = ["Pour qui", "Quand et où", "Coordonnées et paiement", "Vérification"] as const;

export function StepProgress({ step }: { readonly step: number }) {
  return (
    <div className="mb-6">
      <p className="text-sm text-muted-foreground">Étape {step} sur 4 · {STEP_TITLES[step - 1]}</p>
      <div aria-hidden className="mt-2 flex gap-1.5">
        {STEP_TITLES.map((title, index) => (
          <span key={title} className={cn("h-1.5 flex-1 rounded-full", index < step ? "bg-brand" : "bg-border")} />
        ))}
      </div>
    </div>
  );
}
