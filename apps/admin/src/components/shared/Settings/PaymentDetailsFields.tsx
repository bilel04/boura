import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PaymentDetails } from "@/types";
import { SettingsCard } from "./SettingsCard";

const FIELDS = [
  { key: "beneficiary", label: "Bénéficiaire", max: 100, help: "Nom à qui envoyer un mandat ou un virement." },
  { key: "rib", label: "RIB", max: 60, help: "Sans bénéficiaire, ni virement ni mandat ne sont proposés. Sans RIB, pas de virement." },
  { key: "iban", label: "IBAN", max: 60, help: "Facultatif, pour un virement depuis l’étranger." },
] as const;

export function PaymentDetailsFields({ details, draft, failed, onRetry, onChange, askPassword, password, onPassword }: {
  readonly details: PaymentDetails | undefined;
  readonly draft: Partial<PaymentDetails>;
  readonly failed: boolean;
  readonly onRetry: () => void;
  readonly onChange: <K extends keyof PaymentDetails>(key: K, value: PaymentDetails[K]) => void;
  /** Le compte change : le mot de passe est redemandé. */
  readonly askPassword: boolean;
  readonly password: string;
  readonly onPassword: (value: string) => void;
}) {
  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <SettingsCard
        title="Paiement d’avance"
        titleClassName="sr-only lg:not-sr-only"
        description="Ce que le client voit sur le suivi de sa commande"
      >
        {failed && !details && (
          <p role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">
            Coordonnées indisponibles.
            <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={onRetry}>Réessayer</Button>
          </p>
        )}
        <div className="grid items-start gap-4 sm:grid-cols-2">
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
          {askPassword && (
            <div className="space-y-1.5">
              <Label htmlFor="payment-password">Votre mot de passe</Label>
              <Input
                id="payment-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => onPassword(event.target.value)}
                aria-describedby="payment-password-help"
                className="min-h-11 scroll-mb-[var(--settings-actions-height,4.5rem)] border-herbier-field"
              />
              <p id="payment-password-help" className="text-sm text-muted-foreground">
                Demandé pour changer le compte. La boutique reçoit un e-mail d’alerte.
              </p>
            </div>
          )}
        </div>
      </SettingsCard>
      <SettingsCard title="Mandat">
        <label className="flex min-h-11 cursor-pointer items-center gap-3 font-medium">
          <input
            type="checkbox"
            className="size-5 shrink-0 accent-primary"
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
      </SettingsCard>
    </div>
  );
}
