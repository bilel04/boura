import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PaymentDetails } from "@/types";

const FIELDS = [
  { key: "beneficiary", label: "Bénéficiaire", max: 100, help: "Nom à qui envoyer un mandat ou un virement." },
  { key: "rib", label: "RIB", max: 60, help: "Sans bénéficiaire, ni virement ni mandat ne sont proposés. Sans RIB, pas de virement." },
] as const;

export function PaymentDetailsFields({ details, draft, failed, onRetry, onChange }: {
  readonly details: PaymentDetails | undefined;
  readonly draft: Partial<PaymentDetails>;
  readonly failed: boolean;
  readonly onRetry: () => void;
  readonly onChange: <K extends keyof PaymentDetails>(key: K, value: PaymentDetails[K]) => void;
}) {
  return (
    <>
      <p className="text-sm text-muted-foreground">Ce que le client voit sur le suivi de sa commande</p>
      {failed && !details && (
        <p role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">
          Coordonnées indisponibles.
          <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={onRetry}>Réessayer</Button>
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {FIELDS.map(({ key, label, max, help }) => (
          <div key={key} className="space-y-1.5">
            <Label htmlFor={`payment-${key}`}>{label}</Label>
            <Input
              id={`payment-${key}`}
              maxLength={max}
              disabled={!details}
              value={draft[key] ?? details?.[key] ?? ""}
              onChange={(event) => onChange(key, event.target.value)}
              aria-describedby={`payment-${key}-help`}
              className="min-h-11 scroll-mb-[var(--settings-actions-height,4.5rem)] border-herbier-field"
            />
            <p id={`payment-${key}-help`} className="text-sm text-muted-foreground">{help}</p>
          </div>
        ))}
      </div>
      <label className="flex min-h-11 items-center gap-2 font-medium">
        <input
          type="checkbox"
          disabled={!details}
          checked={draft.mandate ?? details?.mandate ?? false}
          onChange={(event) => onChange("mandate", event.target.checked)}
          aria-describedby="payment-mandate-help"
        />
        Proposer le mandat Western Union ou MoneyGram
      </label>
      <p id="payment-mandate-help" className="text-sm text-muted-foreground">
        À cocher seulement avec l’accord écrit des agences.
      </p>
    </>
  );
}
