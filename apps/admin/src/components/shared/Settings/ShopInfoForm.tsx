import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ShopInfo, ShopInfoKey } from "@/types/shop-info";

interface ShopField {
  key: ShopInfoKey;
  label: string;
  help?: string;
  multiline?: boolean;
  type?: "email" | "tel" | "url";
  max: number;
}

const FIELDS: ShopField[] = [
  {
    key: "phone",
    label: "Téléphone",
    type: "tel",
    max: 30,
    help: "Numéro tunisien à 8 chiffres. Il est utilisé pour les commandes par téléphone.",
  },
  { key: "email", label: "E-mail", type: "email", max: 120 },
  { key: "address", label: "Adresse", multiline: true, max: 200 },
  { key: "hours", label: "Horaires", multiline: true, max: 200 },
  { key: "facebook", label: "Facebook", type: "url", max: 200 },
  { key: "instagram", label: "Instagram", type: "url", max: 200 },
  {
    key: "openingAnnouncement",
    label: "Annonce Boura 2",
    multiline: true,
    max: 500,
    help: "Texte affiché sur la page publique Boura 2.",
  },
  { key: "houmtSoukAddress", label: "Houmt Souk : adresse", multiline: true, max: 200 },
  { key: "houmtSoukPhone", label: "Houmt Souk : téléphone", type: "tel", max: 30 },
  { key: "houmtSoukHours", label: "Houmt Souk : horaires", multiline: true, max: 200 },
];

type ShopDraft = Partial<ShopInfo>;

export function shopFieldError(key: ShopInfoKey, value: string) {
  const raw = value.trim();
  if (!raw) return;
  const max = FIELDS.find((field) => field.key === key)?.max;
  if (max && [...raw].length > max) return `Maximum ${max} caractères.`;
  if (
    (key === "phone" || key === "houmtSoukPhone") &&
    !/^(?:\+216|00216|216)?\d{8}$/.test(raw.replace(/[\s.-]/g, ""))
  ) {
    return "Saisissez un numéro tunisien à 8 chiffres.";
  }
  if (key === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) {
    return "Adresse e-mail incomplète ou invalide.";
  }
  if (/address|hours/i.test(key) && key !== "email" && [...raw].length < 3)
    return "Saisissez au moins 3 caractères.";
  if (
    key === "instagram" &&
    !/^https:\/\/((www|m)\.)?(instagram\.com|instagr\.am)\/\S+$/i.test(raw)
  ) {
    return "Saisissez un lien Instagram en https.";
  }
  if (
    key === "facebook" &&
    !/^https:\/\/((www|m)\.)?(facebook\.com|fb\.com)\/\S+$/i.test(raw)
  ) {
    return "Saisissez un lien Facebook en https.";
  }
}

export function ShopInfoFields({
  info,
  draft,
  onChange,
}: {
  info: ShopInfo;
  draft: ShopDraft;
  onChange: (key: ShopInfoKey, value: string) => void;
}) {
  return (
    <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
      <div>
        <h2 className="font-heading text-xl text-primary">
          Coordonnées de la boutique
        </h2>
        <p className="text-sm text-muted-foreground">
          Affichées sur la vitrine. Un champ vide rétablit sa valeur par défaut.
        </p>
      </div>
      <label className="flex min-h-11 items-center gap-2 font-medium">
        <input
          type="checkbox"
          checked={(draft.houmtSoukActive ?? info.houmtSoukActive) === "true"}
          onChange={(event) => onChange("houmtSoukActive", String(event.target.checked))}
        />
        Proposer la boutique de Houmt Souk sur le site (adresse et téléphone requis)
      </label>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FIELDS.map(({ key, label, help, multiline, type }) => {
          const id = `shop-${key}`;
          const error =
            draft[key] !== undefined && draft[key] !== info[key]
              ? shopFieldError(key, draft[key])
              : undefined;
          const props = {
            id,
            value: draft[key] ?? info[key],
            onChange: (
              event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
            ) => onChange(key, event.target.value),
            "aria-invalid": Boolean(error),
            "aria-describedby":
              [help && `${id}-help`, error && `${id}-error`]
                .filter(Boolean)
                .join(" ") || undefined,
            className:
              "min-h-11 scroll-mb-[var(--settings-actions-height,4.5rem)] border-herbier-field",
          };
          return (
            <div
              key={key}
              className={`space-y-1.5 ${key === "openingAnnouncement" ? "sm:col-span-full" : ""}`}
            >
              <Label htmlFor={id}>{label}</Label>
              {multiline ? (
                <Textarea rows={3} {...props} />
              ) : (
                <Input type={type ?? "text"} {...props} />
              )}
              {help && (
                <p id={`${id}-help`} className="text-sm text-muted-foreground">
                  {help}
                </p>
              )}
              {error && (
                <p id={`${id}-error`} className="text-sm text-destructive">
                  {error}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
