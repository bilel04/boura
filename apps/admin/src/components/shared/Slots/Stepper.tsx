import { Button } from "@/components/ui/button";
import { Minus, Plus } from "lucide-react";

/** Nombre de bouquets d'un créneau, un appui à la fois. */
export function Stepper({ value, slot, onChange, busy = false }: {
  readonly value: number;
  /** « 9 h – 12 h » : distingue les boutons d'un créneau à l'autre. */
  readonly slot: string;
  readonly onChange: (value: number) => void;
  readonly busy?: boolean;
}) {
  // `aria-disabled` plutôt que `disabled` : le bouton garde le focus pendant l'enregistrement
  const button = (delta: -1 | 1, label: string) => {
    const off = busy || value + delta < 0 || value + delta > 1000;
    return (
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="size-11 shrink-0 rounded-full aria-disabled:opacity-50"
        aria-label={`${label}, ${slot}`}
        aria-disabled={off}
        onClick={() => {
          if (!off) onChange(value + delta);
        }}
      >
        {delta < 0 ? <Minus aria-hidden className="size-4" /> : <Plus aria-hidden className="size-4" />}
      </Button>
    );
  };
  return (
    <div className="flex items-center gap-3">
      {button(-1, "Moins de places")}
      <span className="min-w-10 text-center text-2xl font-semibold text-primary tabular-nums">{value}</span>
      {button(1, "Plus de places")}
    </div>
  );
}
