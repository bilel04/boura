"use client";

import { Header } from "@/components/shared/Header/Header";
import { ListError } from "@/components/shared/LoadState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFailedJobs } from "@/queries/jobs";
import { usePaymentDetails, useSettings, useUpdatePaymentDetails, useUpdateSettings } from "@/queries/settings";
import { useShopInfo, useUpdateShopInfo } from "@/queries/shop-info";
import type { PaymentDetails } from "@/types";
import type {
  AdminSettings,
  Setting,
  SettingKey,
  SettingSource,
} from "@/types/settings";
import type { ShopInfo, ShopInfoKey } from "@/types/shop-info";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { FormEvent, ReactNode } from "react";
import { FailedEmails } from "./FailedEmails";
import { PaymentDetailsFields } from "./PaymentDetailsFields";
import { useUnsavedSettings } from "./SettingsNavigation";
import { SettingsSection } from "./SettingsSection";
import { SettingsSkeleton } from "./SettingsSkeleton";
import { ShopInfoFields, shopFieldError } from "./ShopInfoForm";

type SectionId = "payment" | "delivery" | "shop" | "catalog" | "emails";

const GROUPS: {
  id: "delivery" | "catalog";
  fields: { key: SettingKey; label: string; help: string }[];
}[] = [
  {
    id: "delivery",
    fields: [
      {
        key: "sameDayCutoffHour",
        label: "Heure limite de commande",
        help: "0 désactive la livraison du jour.",
      },
      {
        key: "prepHours",
        label: "Heures de préparation",
        help: "Avant le début du créneau.",
      },
      {
        key: "paymentHours",
        label: "Délai de paiement (heures)",
        help: "Virement, mandat ou boutique.",
      },
      {
        key: "bookingHorizonDays",
        label: "Jours réservables à l’avance",
        help: "Jusqu’où le site laisse choisir une date.",
      },
    ],
  },
  {
    id: "catalog",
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
    return `Entre ${setting.min} et ${setting.max}`;
}

const trimmed = (value: string | boolean | undefined) => (typeof value === "string" ? value.trim() : value);

export function SettingsView() {
  const settings = useSettings();
  const shop = useShopInfo();

  if (!settings.data || !shop.data) {
    if (!settings.isError && !shop.isError) return <SettingsPageFrame><SettingsSkeleton /></SettingsPageFrame>;
    return (
      <SettingsPageFrame>
        <ListError
          title="Impossible de charger les réglages"
          onRetry={() => {
            if (!settings.data) void settings.refetch();
            if (!shop.data) void shop.refetch();
          }}
        />
      </SettingsPageFrame>
    );
  }

  return <SettingsForm settings={settings.data} shop={shop.data} />;
}

/** Le titre et, sur ordinateur, le bouton d’enregistrement dans l’en-tête. */
function SettingsPageFrame({ actions, children }: { readonly actions?: ReactNode; readonly children: ReactNode }) {
  return (
    <>
      <Header title="Réglages" actions={actions} />
      <div className="min-w-0 bg-herbier-canvas p-4 sm:p-6">{children}</div>
    </>
  );
}

function SettingsForm({
  settings,
  shop,
}: {
  settings: AdminSettings;
  shop: ShopInfo;
}) {
  const formId = useId();
  const updateSettings = useUpdateSettings();
  const updateShop = useUpdateShopInfo();
  const payment = usePaymentDetails();
  const updatePayment = useUpdatePaymentDetails();
  const failedJobs = useFailedJobs();
  const failedCount = failedJobs.data?.length ?? 0;
  const [paymentDraft, setPaymentDraft] = useState<Partial<PaymentDetails>>({});
  // Deux états : plusieurs sections ouvertes sur téléphone, une seule à l'écran sur ordinateur
  const [open, setOpen] = useState<SectionId[]>([]);
  const [current, setCurrent] = useState<SectionId>("payment");
  const formRef = useRef<HTMLFormElement>(null);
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
  const changedPayment = (Object.keys(paymentDraft) as (keyof PaymentDetails)[]).filter(
    (key) => trimmed(paymentDraft[key]) !== payment.data?.[key],
  );
  const invalid = [
    ...changedNumbers.filter((key) => numberErrors[key]),
    ...changedShop.filter((key) => shopFieldError(key, shopDraft[key] ?? "")),
  ];
  const changes = changedNumbers.length + changedShop.length + changedPayment.length;
  const dirty = changes > 0;
  useUnsavedSettings(dirty);

  function changeNumber(key: SettingKey, value: string | null) {
    setFeedback(undefined);
    setNumberDraft((draft) => ({ ...draft, [key]: value }));
  }

  const sectionOf = (key: SettingKey | ShopInfoKey): SectionId =>
    GROUPS.find(({ fields }) => fields.some((field) => field.key === key))?.id ?? "shop";

  function show(id: SectionId) {
    setOpen((sections) => (sections.includes(id) ? sections : [...sections, id]));
    setCurrent(id);
  }

  function goTo(id: SectionId) {
    flushSync(() => show(id));
    const section = document.getElementById(`settings-${id}`);
    section?.scrollIntoView({ block: "start" });
    section?.focus({ preventScroll: true });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dirty || saving) return;

    if (invalid.length) {
      // Dans l'ordre de l'écran : sur ordinateur, seule la section courante est visible
      const faulty = sections.map(({ id }) => id).filter((id) => invalid.some((key) => sectionOf(key) === id));
      flushSync(() => {
        // La première section fautive est ajoutée en dernier : c'est elle qui reste affichée
        [...faulty].reverse().forEach(show);
        setFeedback({
          saved: false,
          message: `Rien n’a été enregistré. Corrigez ${invalid.length} champ${invalid.length > 1 ? "s" : ""}.`,
        });
      });
      formRef.current?.querySelector<HTMLElement>(`#settings-${faulty[0]} [aria-invalid="true"]`)?.focus();
      return;
    }

    setFeedback(undefined);
    setSaving(true);
    const [numbers, contacts, coordinates] = await Promise.allSettled([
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
      changedPayment.length &&
        updatePayment.mutateAsync(
          Object.fromEntries(changedPayment.map((key) => [key, trimmed(paymentDraft[key])])),
        ),
    ]);
    if (numbers.status === "fulfilled") setNumberDraft({});
    if (contacts.status === "fulfilled") setShopDraft({});
    if (coordinates.status === "fulfilled") setPaymentDraft({});
    setSaving(false);

    const results = [
      { label: "Catalogue et livraison", sent: changedNumbers.length, result: numbers },
      { label: "Coordonnées de la boutique", sent: changedShop.length, result: contacts },
      { label: "Coordonnées de paiement", sent: changedPayment.length, result: coordinates },
    ];
    const failures = results.flatMap(({ label, result }) =>
      result.status === "rejected" ? [{ label, detail: updateError(result.reason) }] : [],
    );
    if (!failures.length) {
      setFeedback({ saved: true, message: "Réglages enregistrés." });
      return;
    }
    const partial = results.some(({ sent, result }) => sent > 0 && result.status === "fulfilled");
    setFeedback({
      saved: false,
      message: `${partial ? "Enregistrement partiel. " : ""}Échec pour ${failures.map(({ label }) => label).join(" et ")}. ${failures.map(({ detail }) => detail).filter(Boolean).join(" ")} Réessayez.`,
    });
  }

  const { countedOrders, minOrders, windowDays } = settings.popularity;

  const value = (key: SettingKey) => byKey[key].value;
  const sections: { id: SectionId; title: string; summary: string }[] = [
    {
      id: "payment",
      title: "Paiement d’avance",
      summary: payment.data
        ? `${payment.data.beneficiary || "Sans bénéficiaire"} · ${payment.data.rib ? "RIB renseigné" : "sans RIB"}`
        : payment.isError ? "Coordonnées indisponibles" : "Chargement…",
    },
    {
      id: "delivery",
      title: "Livraison",
      summary: `${value("sameDayCutoffHour") ? `Limite ${value("sameDayCutoffHour")} h` : "Pas de livraison le jour même"} · préparation ${value("prepHours")} h`,
    },
    { id: "shop", title: "Boutique", summary: shop.phone || "Sans téléphone" },
    {
      id: "catalog",
      title: "Catalogue",
      summary: value("newBadgeDays") ? `Nouveau : ${value("newBadgeDays")} jours` : "Badge « Nouveau » désactivé",
    },
    {
      id: "emails",
      title: "E-mails non envoyés",
      summary: failedCount
        ? `${failedCount} en échec`
        : failedJobs.isError ? "Liste indisponible" : failedJobs.data ? "Aucun échec" : "Chargement…",
    },
  ];

  function numberFields(id: "delivery" | "catalog") {
    return (
      <div className={`grid gap-4 ${id === "catalog" ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}>
        {GROUPS.find((group) => group.id === id)!.fields.map(({ key, label, help }) => {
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
                onChange={(event) => changeNumber(key, event.target.value)}
                aria-invalid={Boolean(error)}
                aria-describedby={`${key}-help${error ? ` ${key}-error` : ""}`}
                className="min-h-11 scroll-mb-[var(--settings-actions-height,4.5rem)] border-herbier-field"
              />
              {error && (
                <p className="text-sm text-destructive" id={`${key}-error`}>
                  {error}
                </p>
              )}
              <p id={`${key}-help`} className="text-sm text-muted-foreground">
                {help}
              </p>
              <div className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                <span>
                  {reset ? "Valeur de repli à appliquer" : SOURCE_LABELS[setting.source]}
                </span>
                {setting.source === "database" && (
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11 rounded-full"
                    aria-label={reset ? `Annuler le rétablissement · ${label}` : `Rétablir · ${label}`}
                    onClick={() => {
                      if (reset) {
                        setNumberDraft(({ [key]: _, ...draft }) => draft);
                        setFeedback(undefined);
                      } else changeNumber(key, null);
                    }}
                  >
                    {reset ? "Annuler le rétablissement" : `Rétablir (${setting.fallbackValue})`}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  const content: Record<SectionId, ReactNode> = {
    payment: (
      <PaymentDetailsFields
        details={payment.data}
        draft={paymentDraft}
        failed={payment.isError}
        onRetry={() => void payment.refetch()}
        onChange={(key, next) => {
          setFeedback(undefined);
          setPaymentDraft((draft) => ({ ...draft, [key]: next }));
        }}
      />
    ),
    delivery: numberFields("delivery"),
    shop: (
      <ShopInfoFields
        info={shop}
        draft={shopDraft}
        onChange={(key, next) => {
          setFeedback(undefined);
          setShopDraft((draft) => ({ ...draft, [key]: next }));
        }}
      />
    ),
    catalog: (
      <>
        {numberFields("catalog")}
        <p className="rounded-lg bg-accent p-3 text-sm text-accent-foreground">
          {countedOrders} commande{countedOrders !== 1 ? "s" : ""} sur{" "}
          {windowDays} jours pour un seuil de {minOrders}.{" "}
          {countedOrders >= minOrders
            ? "Tri par popularité actif."
            : "Tri par popularité inactif."}
        </p>
      </>
    ),
    emails: <FailedEmails />,
  };

  const saveButton = (className: string) => (
    <Button type="submit" form={formId} disabled={!dirty || saving} className={className}>
      {saving && <Loader2 aria-hidden className="size-4 animate-spin" />}
      {saving ? "Enregistrement…" : "Enregistrer les réglages"}
    </Button>
  );

  return (
    <SettingsPageFrame actions={saveButton("hidden rounded-full lg:inline-flex")}>
    <form
      id={formId}
      ref={formRef}
      className="mx-auto grid max-w-5xl content-start items-start gap-4 pb-[var(--settings-actions-height,4.5rem)] lg:grid-cols-[14rem_minmax(0,1fr)] lg:pb-0"
      onSubmit={save}
      noValidate
    >
      <div
        ref={actionsRef}
        className={`fixed inset-x-0 bottom-0 z-20 flex max-h-[45dvh] flex-wrap items-center justify-end gap-3 overflow-y-auto border-t bg-herbier-canvas px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:static lg:col-span-2 sm:px-6 lg:max-h-none lg:overflow-visible lg:border-0 lg:px-0 lg:py-0${feedback || dirty ? "" : " lg:hidden"}`}
      >
        {feedback ? (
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
        ) : (
          dirty && (
            <p role="status" className="mr-auto text-sm text-muted-foreground">
              {changes} modification{changes > 1 ? "s" : ""} non enregistrée{changes > 1 ? "s" : ""}
            </p>
          )
        )}
        {saveButton("min-h-11 w-full rounded-full lg:hidden")}
      </div>

      {failedCount > 0 && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-card p-4 lg:col-span-2">
          <p className="flex items-center gap-2 font-medium text-destructive">
            <AlertTriangle aria-hidden className="size-4 shrink-0" />
            {failedCount} e-mail{failedCount > 1 ? "s" : ""} non envoyé{failedCount > 1 ? "s" : ""}
          </p>
          <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => goTo("emails")}>
            Voir les e-mails
          </Button>
        </div>
      )}

      <nav aria-label="Sections des réglages" className="sticky top-4 hidden gap-1 lg:grid">
        {sections.map(({ id, title }) => (
          <button
            key={id}
            type="button"
            aria-current={current === id ? "true" : undefined}
            className="min-h-11 rounded-lg border border-transparent px-3 text-left text-sm font-medium aria-[current]:border-primary aria-[current]:bg-card aria-[current]:text-primary"
            onClick={() => show(id)}
          >
            {title}{id === "emails" && failedCount > 0 && ` (${failedCount})`}
          </button>
        ))}
      </nav>

      <fieldset disabled={saving} className="min-w-0 space-y-3">
        <legend className="sr-only">Réglages de la boutique</legend>
        {sections.map(({ id, title, summary }) => (
          <SettingsSection
            key={id}
            id={id}
            title={title}
            summary={summary}
            open={open.includes(id)}
            current={current === id}
            onToggle={() => {
              setOpen((ids) => (ids.includes(id) ? ids.filter((one) => one !== id) : [...ids, id]));
              setCurrent(id);
            }}
          >
            {content[id]}
          </SettingsSection>
        ))}
      </fieldset>
    </form>
    </SettingsPageFrame>
  );
}

function updateError(reason: unknown) {
  return reason instanceof Error ? reason.message : "";
}
