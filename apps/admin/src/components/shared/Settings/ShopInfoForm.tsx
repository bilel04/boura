import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { normalizeTunisianPhone, phoneHref, SHOP_MESSAGES, whatsappHref } from "@/lib/shop-links";
import type { AdminShopInfo, ShopInfo, ShopInfoKey } from "@/types/shop-info";
import { Camera, Globe, Mail, MessageCircle, Phone, type LucideIcon } from "lucide-react";
import { SettingsCard } from "./SettingsCard";
import { ShopLinks, type ShopLink } from "./ShopLinks";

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
    help: "Numéro tunisien à 8 chiffres. Utilisé aussi pour WhatsApp.",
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

/** Une boutique proposée doit dire où elle est et comment l'appeler : l'API refuse tout l'enregistrement sinon. */
function isRequired(key: ShopInfoKey, info: AdminShopInfo, draft: ShopDraft) {
  return (
    (key === "houmtSoukPhone" || key === "houmtSoukAddress") &&
    (draft.houmtSoukActive ?? info.houmtSoukActive) === "true"
  );
}

/** Les champs qui bloquent l'enregistrement, chacun avec sa raison. */
export function shopErrors(info: AdminShopInfo, draft: ShopDraft) {
  const errors: Partial<Record<ShopInfoKey, string>> = {};
  for (const { key } of FIELDS) {
    const value = draft[key];
    const touched = value !== undefined || draft.houmtSoukActive !== undefined;
    if (touched && isRequired(key, info, draft) && !(value ?? info[key] ?? "").trim()) {
      errors[key] = "Obligatoire tant que la boutique est proposée sur le site.";
    } else if (value !== undefined && value !== info[key]) {
      const error = shopFieldError(key, value);
      if (error) errors[key] = error;
    }
  }
  return errors;
}

/** Ce que devient un champ, dit sous lui : enregistré, par défaut, modifié ou vide. */
function originText(key: ShopInfoKey, info: AdminShopInfo, draft: ShopDraft) {
  const value = (draft[key] ?? info[key] ?? "").trim();
  const modified = draft[key] !== undefined && value !== info[key];
  const fallback = info.defaults?.[key];
  if (!value) {
    // L'erreur dit déjà quoi faire
    if (isRequired(key, info, draft)) return;
    if (key === "houmtSoukPhone") return { modified, text: "Vide : le site donne le numéro de Midoun." };
    if (fallback === "") return { modified, text: "Vide : rien ne s’affiche." };
    if (fallback) return { modified, text: `Vide : la valeur par défaut reviendra, ${fallback.replace("\n", ", ")}.` };
  }
  if (modified) return { modified, text: "Modifié, pas encore enregistré" };
  const source = info.sources?.[key];
  if (!source) return;
  return { modified, saved: source === "database", text: source === "database" ? "Valeur enregistrée" : "Valeur par défaut" };
}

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
  info: AdminShopInfo;
  draft: ShopDraft;
  onChange: (key: ShopInfoKey, value: string) => void;
}) {
  const errors = shopErrors(info, draft);

  function field(name: ShopInfoKey) {
    const { key, label, help, multiline, type } = FIELDS.find((one) => one.key === name)!;
    const id = `shop-${key}`;
    const error = errors[key];
    const origin = originText(key, info, draft);
    const props = {
      id,
      value: draft[key] ?? info[key],
      onChange: (
        event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
      ) => onChange(key, event.target.value),
      "aria-invalid": Boolean(error),
      "aria-describedby":
        [help && `${id}-help`, error && `${id}-error`, origin && `${id}-origin`]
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
        {origin && (
          <p id={`${id}-origin`} className={origin.modified ? "text-sm font-medium text-warning-ink" : "text-sm text-muted-foreground"}>
            {origin.text}
          </p>
        )}
        {origin?.saved && !isRequired(key, info, draft) && (
          <button
            type="button"
            className="min-h-11 cursor-pointer text-sm font-medium text-primary underline underline-offset-4"
            aria-label={`Rétablir la valeur par défaut · ${label}${key.startsWith("houmtSouk") ? " de Houmt Souk" : ""}`}
            onClick={() => onChange(key, "")}
          >
            Rétablir la valeur par défaut
          </button>
        )}
      </div>
    );
  }

  /** La valeur que le site montrera : la saisie, ou le défaut si le champ est vidé. */
  const effective = (key: ShopInfoKey) => (draft[key] ?? info[key] ?? "").trim() || (info.defaults?.[key] ?? "");

  function phoneLinks(phone: string, shop: keyof typeof SHOP_MESSAGES, place: string): ShopLink[] {
    const number = shopFieldError("phone", phone) ? null : normalizeTunisianPhone(phone);
    return [
      { label: `Appeler ${place}`, icon: Phone, href: number ? phoneHref(number) : undefined, target: number ?? undefined },
      {
        label: `WhatsApp ${place}`,
        icon: MessageCircle,
        href: number ? whatsappHref(SHOP_MESSAGES[shop], number) : undefined,
        target: number ? `wa.me/${number.replace(/\D/g, "")}` : undefined,
      },
    ];
  }

  function onlineLink(key: "email" | "facebook" | "instagram", label: string, icon: LucideIcon): ShopLink {
    const value = effective(key);
    const valid = value && !shopFieldError(key, value);
    return {
      label,
      icon,
      href: valid ? (key === "email" ? `mailto:${value}` : value) : undefined,
      target: value.replace(/^https:\/\/(www\.)?/, ""),
    };
  }

  const houmtShown = (draft.houmtSoukActive ?? info.houmtSoukActive) === "true";

  return (
    <div className="grid items-start gap-6 xl:grid-cols-2 2xl:grid-cols-3">
      <SettingsCard
        title="Boutique de Midoun"
        description="Affichée sur la vitrine. Un champ vide rétablit sa valeur par défaut."
      >
        {field("phone")}
        <ShopLinks text="Le numéro de Midoun, partout sur le site." links={phoneLinks(effective("phone"), "MIDOUN", "Midoun")} />
        {(["address", "hours"] as const).map(field)}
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
        {field("houmtSoukPhone")}
        <ShopLinks
          text={houmtShown ? "Sur la page Houmt Souk du site." : "Pas encore visible : la boutique n’est pas proposée sur le site."}
          links={phoneLinks(effective("houmtSoukPhone") || effective("phone"), "HOUMT_SOUK", "Houmt Souk")}
        />
        {([
          "houmtSoukAddress",
          "houmtSoukHours",
          "houmtSoukOpeningDate",
          "houmtSoukOpeningStart",
          "houmtSoukOpeningEnd",
        ] as const).map(field)}
      </SettingsCard>
      <SettingsCard title="En ligne" description="Pour les deux boutiques.">
        {(["email", "facebook", "instagram"] as const).map(field)}
        <ShopLinks
          text="Dans le pied de page du site."
          links={[
            onlineLink("email", "E-mail", Mail),
            onlineLink("facebook", "Facebook", Globe),
            onlineLink("instagram", "Instagram", Camera),
          ]}
        />
      </SettingsCard>
    </div>
  );
}
