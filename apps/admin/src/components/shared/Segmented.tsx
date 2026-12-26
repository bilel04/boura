import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

export const segmentClass =
  "flex min-h-11 min-w-0 cursor-pointer items-center justify-center gap-1 rounded-lg border border-transparent text-center text-sm font-medium";

/** Pastille de choix (créneau, livreur, journal) : le choix actif est rose, bordé de vert. */
export const chipClass =
  "min-h-11 cursor-pointer rounded-full border border-input bg-card px-4 text-sm font-semibold aria-pressed:border-primary aria-pressed:bg-rose-soft aria-pressed:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60";

/** Contrôle segmenté à boutons : le choix actif est blanc, bordé de vert et coché. */
export function Segmented<T extends string | number | null | undefined>({ label, options, value, onChange, className, itemClassName }: {
  readonly label: string;
  readonly options: readonly (readonly [T, string])[];
  readonly value: T | null | undefined;
  readonly onChange: (value: T) => void;
  readonly className?: string;
  readonly itemClassName?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn("flex flex-wrap gap-1 rounded-xl bg-segment p-1", className)}>
      {options.map(([option, text]) => (
        <button
          key={String(option)}
          type="button"
          aria-pressed={value === option}
          className={cn(
            segmentClass,
            "px-3 aria-pressed:border-primary aria-pressed:bg-card aria-pressed:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            itemClassName,
          )}
          onClick={() => onChange(option)}
        >
          {value === option && <Check aria-hidden className="size-3 shrink-0" />}
          {text}
        </button>
      ))}
    </div>
  );
}
