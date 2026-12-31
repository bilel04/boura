import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const pill =
  "flex min-h-11 min-w-0 cursor-pointer items-center justify-center rounded-full border border-input bg-card text-center text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60";

/** Pastille de choix : le choix actif est rose, bordé de vert. */
export const chipClass = `${pill} px-4 aria-pressed:border-primary aria-pressed:bg-rose aria-pressed:text-primary`;

/** La même pastille pour un bouton radio masqué (`peer sr-only`) placé juste avant. */
export const radioChipClass = `${pill} px-3 peer-checked:border-primary peer-checked:bg-rose peer-checked:text-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring peer-disabled:cursor-default`;

/** Groupe de pastilles dont une seule est active. */
export function Segmented<T extends string | number | null | undefined>({ label, options, value, onChange, className, itemClassName }: {
  readonly label: string;
  readonly options: readonly (readonly [T, ReactNode])[];
  readonly value: T | null | undefined;
  readonly onChange: (value: T) => void;
  readonly className?: string;
  readonly itemClassName?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn("flex flex-wrap gap-2", className)}>
      {options.map(([option, text]) => (
        <button
          key={String(option)}
          type="button"
          aria-pressed={value === option}
          className={cn(chipClass, itemClassName)}
          onClick={() => onChange(option)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
