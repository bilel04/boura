"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSettings, useUpdateSettings } from "@/queries/settings";
import { useShopInfo, useUpdateShopInfo } from "@/queries/shop-info";
import type {
  AdminSettings,
  Setting,
  SettingKey,
  SettingSource,
} from "@/types/settings";
import type { ShopInfo, ShopInfoKey } from "@/types/shop-info";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { FailedEmails } from "./FailedEmails";
import { PaymentDetailsCard } from "./PaymentDetailsCard";
import { useUnsavedSettings } from "./SettingsNavigation";
import { SettingsSkeleton } from "./SettingsSkeleton";
import { ShopInfoFields, shopFieldError } from "./ShopInfoForm";

const GROUPS: {
  title: string;
  description: string;
  fields: { key: SettingKey; label: string; help: string }[];
}[] = [
  {
    title: "Catalogue",
    description: "Badge « Nouveau » et popularité",
    fields: [
      {
        key: "newBadgeDays",
        label: "Durée du badge « Nouveau » (jours)",
        help: "Saisissez 0 pour désactiver le badge.",
      },
      {
        key: "popularityMinOrders",
        label: "Seuil de popularité (commandes)",
        help: "Saisissez 0 pour toujours proposer le tri.",
      },
      {
        key: "popularityWindowDays",
        label: "Fenêtre de calcul (jours)",
        help: "Seules les commandes de cette période entrent dans le calcul.",
      },
    ],
  },
  {
    title: "Livraison",
    description: "Commandes pour le jour même",
    fields: [
      {
        key: "sameDayCutoffHour",
        label: "Heure limite de commande",
        help: "Heure entière de 0 à 23, heure de Tunis. Saisissez 0 pour désactiver la livraison du jour.",
      },
      {
        key: "prepHours",
        label: "Heures de préparation",
        help: "Délai minimal entre une commande du site et le début de son créneau.",
      },
      {
        key: "bookingHorizonDays",
        label: "Jours réservables à l’avance",
        help: "Jusqu’où le site laisse choisir une date.",
      },
      {
        key: "paymentHours",
        label: "Délai de paiement (heures)",
        help: "Temps laissé pour un virement, un mandat ou un paiement en boutique, sans dépasser le début de la préparation.",
      },
    ],
  },
];

const FIELDS = GROUPS.flatMap(({ fields }) => fields);
const SOURCE_LABELS: Record<SettingSource, string> = {
  database: "Valeur enregistrée",
  environment: "Valeur du serveur",
  default: "Valeur par défaut",
};

type SettingsDraft = Partial<Record<SettingKey, string | null>>;

function validateNumber(raw: string, setting: Setting) {
  if (!raw.trim()) return "Saisissez une valeur.";
  const number = Number(raw);
  if (!Number.isInteger(number)) return "Saisissez un nombre entier.";
  if (number < setting.min || number > setting.max)
    return `Saisissez un nombre entre ${setting.min} et ${setting.max}.`;
}

export function SettingsView() {
  const settings = useSettings();
  const shop = useShopInfo();

  if (!settings.data || !shop.data) {
    if (!settings.isError && !shop.isError) return <SettingsSkeleton />;
    return (
      <section className="mx-auto max-w-lg space-y-4 rounded-xl border bg-card p-6 text-center">
        <AlertTriangle
          aria-hidden
          className="mx-auto size-6 text-destructive"
        />
        <h1 className="font-heading text-2xl text-primary">
          Chargement impossible
        </h1>
        <p role="alert">Impossible de charger les réglages.</p>
        <Button
          className="min-h-11 rounded-full"
          onClick={() => {
            if (!settings.data) void settings.refetch();
            if (!shop.data) void shop.refetch();
          }}
        >
          Réessayer
        </Button>
      </section>
    );
  }

  return <SettingsForm settings={settings.data} shop={shop.data} />;
}

function SettingsForm({
  settings,
  shop,
}: {
  settings: AdminSettings;
  shop: ShopInfo;
}) {
  const updateSettings = useUpdateSettings();
  const updateShop = useUpdateShopInfo();
  const [numberDraft, setNumberDraft] = useState<SettingsDraft>({});
  const [shopDraft, setShopDraft] = useState<Partial<ShopInfo>>({});
  const [feedback, setFeedback] = useState<{
    saved: boolean;
    message: string;
  }>();
  const [saving, setSaving] = useState(false);
  const actionsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const actions = actionsRef.current;
    const form = actions?.parentElement;
    if (!actions || !form) return;

    // Reserve space for the bar, including feedback that wraps on mobile.
    const observer = new ResizeObserver(() => {
      form.style.setProperty(
        "--settings-actions-height",
        `${actions.offsetHeight}px`,
      );
    });
    observer.observe(actions);
    return () => observer.disconnect();
  }, []);

  const byKey = Object.fromEntries(
    settings.settings.map((setting) => [setting.key, setting]),
  ) as Record<SettingKey, Setting>;
  const changedNumbers = FIELDS.map(({ key }) => key).filter(
    (key) =>
      numberDraft[key] !== undefined &&
      (numberDraft[key] === null ||
        numberDraft[key] !== String(byKey[key].value)),
  );
  const changedShop = (Object.keys(shopDraft) as ShopInfoKey[]).filter(
    (key) => shopDraft[key]?.trim() !== shop[key],
  );
  const numberErrors = Object.fromEntries(
    changedNumbers.map((key) => [
      key,
      numberDraft[key] === null
        ? undefined
        : validateNumber(numberDraft[key] ?? "", byKey[key]),
    ]),
  );
  const hasErrors =
    Object.values(numberErrors).some(Boolean) ||
    changedShop.some((key) => shopFieldError(key, shopDraft[key] ?? ""));
  const dirty = changedNumbers.length > 0 || changedShop.length > 0;
  useUnsavedSettings(dirty);

  function changeNumber(key: SettingKey, value: string | null) {
    setFeedback(undefined);
    setNumberDraft((draft) => ({ ...draft, [key]: value }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dirty || saving || hasErrors) return;

    setFeedback(undefined);
    setSaving(true);
    const [numbers, contacts] = await Promise.allSettled([
      changedNumbers.length &&
        updateSettings.mutateAsync(
          Object.fromEntries(
            changedNumbers.map((key) => [
              key,
              numberDraft[key] === null ? null : Number(numberDraft[key]),
            ]),
          ),
        ),
      changedShop.length &&
        updateShop.mutateAsync(
          Object.fromEntries(
            changedShop.map((key) => [key, shopDraft[key]?.trim() || null]),
          ),
        ),
    ]);
    if (numbers.status === "fulfilled") setNumberDraft({});
    if (contacts.status === "fulfilled") setShopDraft({});
    setSaving(false);

    if (numbers.status === "fulfilled" && contacts.status === "fulfilled") {
      setFeedback({ saved: true, message: "Réglages enregistrés." });
      return;
    }
    const failures = [
      numbers.status === "rejected" && "Catalogue et livraison",
      contacts.status === "rejected" && "Coordonnées de la boutique",
    ].filter(Boolean);
    const partial =
      (numbers.status === "fulfilled" && changedNumbers.length > 0) ||
      (contacts.status === "fulfilled" && changedShop.length > 0);
    const details = [
      numbers.status === "rejected" && updateError(numbers.reason),
      contacts.status === "rejected" && updateError(contacts.reason),
    ].filter(Boolean);
    setFeedback({
      saved: false,
      message: `${partial ? "Enregistrement partiel. " : ""}Échec pour ${failures.join(" et ")}. ${details.join(" ")} Réessayez.`,
    });
  }

  const { countedOrders, minOrders, windowDays } = settings.popularity;

  return (
    <form
      className="mx-auto grid max-w-5xl gap-4 pb-[var(--settings-actions-height,4.5rem)] lg:grid-cols-[minmax(0,1fr)_auto] lg:pb-0"
      onSubmit={save}
      noValidate
    >
      <h1 className="self-center font-heading text-3xl text-primary">
        Réglages
      </h1>
      <fieldset
        disabled={saving}
        className="min-w-0 space-y-4 lg:col-span-2 lg:row-start-2"
      >
        <legend className="sr-only">Réglages de la boutique</legend>
        <div className="space-y-4">
          {GROUPS.map(({ title, description, fields }) => (
            <section
              className="space-y-4 rounded-xl border bg-card p-4 sm:p-6"
              key={title}
            >
              <div>
                <h2 className="font-heading text-xl text-primary">{title}</h2>
                <p className="text-sm text-muted-foreground">{description}</p>
              </div>
              <div
                className={
                  fields.length > 1
                    ? "grid gap-4 lg:grid-cols-3"
                    : "sm:max-w-64"
                }
              >
                {fields.map(({ key, label, help }) => {
                  const setting = byKey[key];
                  const reset = numberDraft[key] === null;
                  const error = numberErrors[key];
                  return (
                    <div key={key} className="space-y-1.5">
                      <Label htmlFor={key}>{label}</Label>
                      <Input
                        id={key}
                        type="number"
                        inputMode="numeric"
                        min={setting.min}
                        max={setting.max}
                        step={1}
                        value={
                          numberDraft[key] ??
                          String(reset ? setting.fallbackValue : setting.value)
                        }
                        onChange={(event) =>
                          changeNumber(key, event.target.value)
                        }
                        aria-invalid={Boolean(error)}
                        aria-describedby={`${key}-help${error ? ` ${key}-error` : ""}`}
                        className="min-h-11 scroll-mb-[var(--settings-actions-height,4.5rem)] border-herbier-field"
                      />
                      <p
                        id={`${key}-help`}
                        className="text-sm text-muted-foreground"
                      >
                        {help}
                      </p>
                      {error && (
                        <p
                          className="text-sm text-destructive"
                          id={`${key}-error`}
                        >
                          {error}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                        <span>
                          {reset
                            ? "Valeur de repli à appliquer"
                            : SOURCE_LABELS[setting.source]}
                        </span>
                        {setting.source === "database" && (
                          <Button
                            type="button"
                            variant="outline"
                            className="min-h-11 rounded-full"
                            aria-label={
                              reset
                                ? `Annuler le rétablissement · ${label}`
                                : `Rétablir · ${label}`
                            }
                            onClick={() => {
                              if (reset) {
                                setNumberDraft(
                                  ({ [key]: _, ...draft }) => draft,
                                );
                                setFeedback(undefined);
                              } else changeNumber(key, null);
                            }}
                          >
                            {reset
                              ? "Annuler le rétablissement"
                              : `Rétablir (${setting.fallbackValue})`}
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {title === "Catalogue" && (
                <p className="rounded-lg bg-accent p-3 text-sm text-accent-foreground">
                  {countedOrders} commande{countedOrders !== 1 ? "s" : ""} sur{" "}
                  {windowDays} jours pour un seuil de {minOrders}.{" "}
                  {countedOrders >= minOrders
                    ? "Tri par popularité actif."
                    : "Tri par popularité inactif."}
                </p>
              )}
            </section>
          ))}
        </div>
        <ShopInfoFields
          info={shop}
          draft={shopDraft}
          onChange={(key, value) => {
            setFeedback(undefined);
            setShopDraft((draft) => ({ ...draft, [key]: value }));
          }}
        />
        <PaymentDetailsCard />
        <FailedEmails />
      </fieldset>

      <div
        ref={actionsRef}
        className="fixed inset-x-0 bottom-0 z-20 flex max-h-[45dvh] flex-wrap items-center justify-end gap-3 overflow-y-auto border-t bg-herbier-canvas px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:static lg:col-start-2 lg:row-start-1 sm:px-6 lg:max-h-none lg:max-w-xl lg:overflow-visible lg:border-0 lg:px-0 lg:py-0"
      >
        {feedback && (
          <p
            className={`mr-auto flex items-start gap-2 text-sm ${feedback.saved ? "text-primary" : "text-destructive"}`}
            role={feedback.saved ? "status" : "alert"}
          >
            {feedback.saved ? (
              <CheckCircle2 aria-hidden className="size-4 shrink-0" />
            ) : (
              <AlertTriangle aria-hidden className="size-4 shrink-0" />
            )}
            {feedback.message}
          </p>
        )}
        <Button
          type="submit"
          disabled={!dirty || saving || hasErrors}
          className="min-h-11 w-full rounded-full lg:w-auto"
        >
          {saving && <Loader2 aria-hidden className="size-4 animate-spin" />}
          {saving ? "Enregistrement…" : "Enregistrer les réglages"}
        </Button>
      </div>
    </form>
  );
}

function updateError(reason: unknown) {
  return reason instanceof Error ? reason.message : "";
}
