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
import type { AdminShopInfo, ShopInfo, ShopInfoKey } from "@/types/shop-info";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { FormEvent, ReactNode } from "react";
import { FailedEmails } from "./FailedEmails";
import { PaymentDetailsFields } from "./PaymentDetailsFields";
import { useUnsavedSettings } from "./SettingsNavigation";
import { SettingsSection } from "./SettingsSection";
import { SettingsSkeleton } from "./SettingsSkeleton";
import { shopErrors, ShopInfoFields } from "./ShopInfoForm";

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
        label: "Commandes pour le jour même : jusqu’à (heure)",
        help: "Passé cette heure, le site ne propose plus aujourd’hui. 0 : jamais le jour même.",
      },
      {
        key: "prepHours",
        label: "Délai minimum avant le créneau (heures)",
        help: "Temps laissé à l’atelier entre la commande et le début du créneau, en livraison comme en retrait.",
      },
      {
        key: "paymentHours",
        label: "Temps pour payer d’avance (heures)",
        help: "Sans paiement à temps, la commande est annulée. Le délai est raccourci si le créneau est proche.",
      },
      {
        key: "bookingHorizonDays",
        label: "Réservation possible jusqu’à (jours)",
        help: "60 : le client peut choisir une date dans les 60 prochains jours.",
      },
    ],
  },
  {
    id: "catalog",
    fields: [
      {
        key: "newBadgeDays",
        label: "Badge « Nouveau » affiché pendant (jours)",
        help: "Un bouquet ajouté depuis moins longtemps porte le badge sur le site. 0 : aucun badge.",
      },
      {
        key: "popularityMinOrders",
        label: "Tri par popularité à partir de (commandes)",
        help: "En dessous, le site montre les bouquets les plus récents d’abord. 0 : tri toujours actif.",
      },
      {
        key: "popularityWindowDays",
        label: "Popularité calculée sur les derniers (jours)",
        help: "Compte les commandes confirmées, en préparation, prêtes ou livrées : site, boutique et téléphone.",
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
      <main className="min-w-0 bg-herbier-canvas p-4 sm:p-6 lg:p-8">{children}</main>
    </>
  );
}

function SettingsForm({
  settings,
  shop,
}: {
  settings: AdminSettings;
  shop: AdminShopInfo;
}) {
  const formId = useId();
  const updateSettings = useUpdateSettings();
  const updateShop = useUpdateShopInfo();
  const payment = usePaymentDetails();
  const updatePayment = useUpdatePaymentDetails();
  const failedJobs = useFailedJobs();
  const failedCount = failedJobs.data?.length ?? 0;
  const [paymentDraft, setPaymentDraft] = useState<Partial<PaymentDetails>>({});
  const [password, setPassword] = useState("");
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
  const askPassword = changedPayment.some((key) => key !== "mandate");
  // Changement annulé : le mot de passe saisi ne reste pas en mémoire
  if (!askPassword && password) setPassword("");
  const invalid = [
    ...changedNumbers.filter((key) => numberErrors[key]),
    ...(Object.keys(shopErrors(shop, shopDraft)) as ShopInfoKey[]),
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

    if (askPassword && !password) {
      flushSync(() => {
        show("payment");
        setFeedback({ saved: false, message: "Rien n’a été enregistré. Saisissez votre mot de passe pour changer le compte." });
      });
      formRef.current?.querySelector<HTMLElement>("#payment-password")?.focus();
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
        updatePayment.mutateAsync({
          ...Object.fromEntries(changedPayment.map((key) => [key, trimmed(paymentDraft[key])])),
          ...(askPassword && { currentPassword: password }),
        }),
    ]);
    if (numbers.status === "fulfilled") setNumberDraft({});
    if (contacts.status === "fulfilled") setShopDraft({});
    if (coordinates.status === "fulfilled") {
      setPaymentDraft({});
      setPassword("");
    }
    setSaving(false);

    const results = [
      { label: "Catalogue et délais", sent: changedNumbers.length, result: numbers },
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
      title: "Commandes en ligne et délais",
      summary: `${value("sameDayCutoffHour") ? `Jour même avant ${value("sameDayCutoffHour")} h` : "Pas de commande le jour même"} · délai ${value("prepHours")} h`,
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

  /** La valeur à l’écran, saisie comprise ; rien tant qu’elle n’est pas valable. */
  function typed(key: SettingKey) {
    const draft = numberDraft[key];
    if (draft === undefined) return byKey[key].value;
    if (draft === null) return byKey[key].fallbackValue;
    return validateNumber(draft, byKey[key]) ? undefined : Number(draft);
  }

  /** Ce que donne la valeur saisie, pour les réglages qui ne se devinent pas. */
  function example(key: SettingKey) {
    const n = typed(key);
    if (n === undefined) return;
    const s = n > 1 ? "s" : "";
    switch (key) {
      case "sameDayCutoffHour":
        return n === 0
          ? "Avec 0, aucune commande n’est acceptée pour le jour même."
          : `Exemple : avec ${n}, une commande passée à ${n - 1} h 59 peut encore être pour aujourd’hui ; à partir de ${n} h, non.`;
      case "newBadgeDays":
        return n === 0
          ? "Avec 0, aucun bouquet n’est marqué « Nouveau »."
          : `Exemple : avec ${n}, un bouquet ajouté aujourd’hui reste « Nouveau » pendant ${n} jour${s}.`;
      case "popularityMinOrders":
        return n === 0
          ? "Avec 0, le site propose toujours le tri par popularité."
          : `Exemple : avec ${n}, le tri s’active à la ${n === 1 ? "première" : `${n}e`} commande de la période.`;
      case "popularityWindowDays":
        return `Exemple : avec ${n}, une commande passée il y a plus de ${n} jour${s} ne compte plus.`;
    }
  }

  function bookingSummary() {
    const cutoff = typed("sameDayCutoffHour");
    const prep = typed("prepHours");
    const payment = typed("paymentHours");
    const horizon = typed("bookingHorizonDays");
    if (cutoff === undefined || prep === undefined || payment === undefined || horizon === undefined) return;
    const slot = prep ? `un créneau qui commence au moins ${prep} h plus tard` : "un créneau pas encore commencé";
    const today = cutoff
      ? `on peut commander pour aujourd’hui jusqu’à ${cutoff} h, sur ${slot}`
      : "on ne peut pas commander pour le jour même";
    return `Sur le site, ${today}, et réserver jusqu’à ${horizon} jour${horizon > 1 ? "s" : ""} à l’avance. Un paiement d’avance doit arriver sous ${payment} h au plus.`;
  }

  function numberFields(id: "delivery" | "catalog") {
    return (
      <div className={`grid items-start gap-4 ${id === "catalog" ? "lg:grid-cols-3" : "lg:grid-cols-2 2xl:grid-cols-4"}`}>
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
                {example(key) && <span className="mt-1 block">{example(key)}</span>}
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
        askPassword={askPassword}
        password={password}
        onPassword={(next) => {
          setFeedback(undefined);
          setPassword(next);
        }}
        onRetry={() => void payment.refetch()}
        onChange={(key, next) => {
          setFeedback(undefined);
          setPaymentDraft((draft) => ({ ...draft, [key]: next }));
        }}
      />
    ),
    delivery: (
      <>
        {numberFields("delivery")}
        {bookingSummary() && <p className="rounded-xl bg-rose-soft p-4 text-sm">{bookingSummary()}</p>}
      </>
    ),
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
        <p className="rounded-xl bg-rose-soft p-4 text-sm">
          Actuellement, {countedOrders} commande{countedOrders !== 1 ? "s" : ""} sur les {windowDays} derniers
          jours, pour un minimum de {minOrders} :{" "}
          {countedOrders >= minOrders
            ? "le tri par popularité est actif sur le site."
            : "le tri par popularité est inactif, le site montre les plus récents d’abord."}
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
    <SettingsPageFrame actions={saveButton("hidden min-h-11 rounded-full px-5 disabled:border-border disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100 lg:inline-flex")}>
    <form
      id={formId}
      ref={formRef}
      className="grid content-start items-start gap-4 pb-[var(--settings-actions-height,4.5rem)] lg:grid-cols-[13.75rem_minmax(0,1fr)] lg:gap-6 lg:pb-0"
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

      <nav aria-label="Sections des réglages" className="sticky top-24 hidden gap-1 lg:grid">
        {sections.map(({ id, title }) => (
          <button
            key={id}
            type="button"
            aria-current={current === id ? "true" : undefined}
            className="min-h-11 cursor-pointer rounded-xl px-4 text-left text-sm font-medium hover:bg-rose-soft aria-[current]:bg-rose aria-[current]:font-semibold aria-[current]:text-primary"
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
            split={id === "payment" || id === "shop"}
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
