import { cn } from "@/lib/utils";
import { Check } from "lucide-react";

/** Le fil des étapes d'un parcours ; `current` compte à partir de 0. */
export function Stepper({ label, steps, current, className }: {
  readonly label: string;
  readonly steps: readonly string[];
  readonly current: number;
  readonly className?: string;
}) {
  return (
    <ol aria-label={label} className={cn("gap-3", className)}>
      {steps.map((step, index) => (
        <li
          key={step}
          aria-current={current === index ? "step" : undefined}
          className={cn(
            "flex items-center gap-2 rounded-lg border-t-2 pt-2 text-sm",
            index <= current ? "border-primary font-semibold text-primary" : "border-border text-muted-foreground",
          )}
        >
          <span
            className={cn(
              "grid size-7 shrink-0 place-items-center rounded-full border",
              index < current ? "border-primary bg-primary text-primary-foreground"
                : index === current ? "border-primary bg-[var(--secondary-container)] text-primary" : "bg-card",
            )}
          >
            {index < current ? <Check aria-hidden className="size-4" /> : index + 1}
          </span>
          {step}
        </li>
      ))}
    </ol>
  );
}
