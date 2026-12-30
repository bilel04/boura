import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ShopInfo, ShopInfoKey } from "@/types/shop-info";
import { SettingsCard } from "./SettingsCard";

interface ShopField {
  key: ShopInfoKey;
  label: string;
  help?: string;
  multiline?: boolean;
  type?: "email" | "tel" | "url" | "date" | "time";
  max?: number;
}

const FIELDS: ShopField[] = [
  {
    key: "phone",
    label: "Téléphone",
    type: "tel",
    max: 30,
    help: "Numéro tunisien à 8 chiffres. Utilisé pour les commandes par téléphone.",
  },
  { key: "email", label: "E-mail", type: "email", max: 120 },
  { key: "address", label: "Adresse", multiline: true, max: 200 },
  { key: "hours", label: "Horaires", multiline: true, max: 200 },
  { key: "facebook", label: "Facebook", type: "url", max: 200 },
  { key: "instagram", label: "Instagram", type: "url", max: 200 },
  { key: "houmtSoukAddress", label: "Adresse", multiline: true, max: 200 },
  { key: "houmtSoukPhone", label: "Téléphone", type: "tel", max: 30 },
  { key: "houmtSoukHours", label: "Horaires", multiline: true, max: 200 },
  {
    key: "houmtSoukOpeningDate",
    label: "Date d’ouverture",
    type: "date",
    help: "Jour de l’inauguration.",
  },
  { key: "houmtSoukOpeningStart", label: "Ce jour-là, ouvre à", type: "time" },
  {
    key: "houmtSoukOpeningEnd",
    label: "Ce jour-là, ferme à",
    type: "time",
    help: "Heure de Tunis.",
  },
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
  function field(name: ShopInfoKey) {
    const { key, label, help, multiline, type } = FIELDS.find((one) => one.key === name)!;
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
      <div key={key} className="space-y-1.5">
        <Label htmlFor={id}>{label}</Label>
        {multiline ? (
          <Textarea rows={2} {...props} />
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
  }

  return (
    <div className="grid items-start gap-6 xl:grid-cols-2 2xl:grid-cols-3">
      <SettingsCard
        title="Boutique de Midoun"
        description="Affichée sur la vitrine. Un champ vide rétablit sa valeur par défaut."
      >
        {(["phone", "address", "hours"] as const).map(field)}
      </SettingsCard>
      <SettingsCard
        title="Boutique de Houmt Souk"
        description="Adresse et téléphone requis pour la proposer."
      >
        <label className="flex min-h-11 cursor-pointer items-center gap-3 font-medium">
          <input
            type="checkbox"
            className="size-5 shrink-0 accent-primary"
            checked={(draft.houmtSoukActive ?? info.houmtSoukActive) === "true"}
            onChange={(event) => onChange("houmtSoukActive", String(event.target.checked))}
          />
          Proposer cette boutique sur le site
        </label>
        {([
          "houmtSoukPhone",
          "houmtSoukAddress",
          "houmtSoukHours",
          "houmtSoukOpeningDate",
          "houmtSoukOpeningStart",
          "houmtSoukOpeningEnd",
        ] as const).map(field)}
      </SettingsCard>
      <SettingsCard title="En ligne">
        {(["email", "facebook", "instagram"] as const).map(field)}
      </SettingsCard>
    </div>
  );
}
