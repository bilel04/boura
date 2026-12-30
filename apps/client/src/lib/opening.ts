import { formatHour } from "@/lib/format";
import type { ShopInfo } from "@/lib/site";

/** Ouverture de Boura Houmt Souk : voir docs/spec-ouverture-houmt-souk.md § 5. */
export type OpeningState = "avant" | "jour-j" | "apres" | "fini";

export type OpeningSettings = Pick<
  ShopInfo,
  "houmtSoukActive" | "houmtSoukOpeningDate" | "houmtSoukOpeningStart" | "houmtSoukOpeningEnd"
>;

export interface Opening {
  state: OpeningState;
  /** Jours de calendrier avant l'ouverture, pour « J-5 » ; 0 à partir du jour même. */
  days: number;
  /** « dimanche 10 janvier » */
  date: string;
  /** « 10/01 » */
  shortDate: string;
  /** « 11 h » */
  start: string;
  /** « 17 h » */
  end: string;
}

/** Nombre de jours après l'ouverture pendant lesquels on dit « Nouvelle boutique ». */
const NEW_SHOP_DAYS = 21;
const DAY_MS = 86_400_000;

// Le fuseau est imposé : le résultat ne dépend pas de l'appareil du visiteur
const TUNIS = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Tunis",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

// Les dates sans heure sont manipulées en UTC, à midi
const LONG_DATE = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
});

function tunisTime(now: number) {
  const parts = Object.fromEntries(TUNIS.formatToParts(now).map((part) => [part.type, part.value]));
  return { day: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

const noon = (day: string) => Date.parse(`${day}T12:00:00Z`);

/** `null` quand il n'y a rien à annoncer : boutique non proposée ou réglages absents. */
export function opening(shop: OpeningSettings | null | undefined, now: number): Opening | null {
  const day = shop?.houmtSoukOpeningDate;
  const start = shop?.houmtSoukOpeningStart;
  const end = shop?.houmtSoukOpeningEnd;
  if (shop?.houmtSoukActive !== "true" || !day || !start || !end || Number.isNaN(noon(day))) return null;

  const today = tunisTime(now);
  const days = Math.round((noon(day) - noon(today.day)) / DAY_MS);
  let state: OpeningState;
  if (days > 0) state = "avant";
  else if (days === 0 && today.time < end) state = "jour-j";
  else state = -days <= NEW_SHOP_DAYS ? "apres" : "fini";

  const [, month, date] = day.split("-");
  return {
    state,
    days: Math.max(days, 0),
    date: LONG_DATE.format(noon(day)).replace(/ 1 /, " 1er "),
    shortDate: `${date}/${month}`,
    start: formatHour(start),
    end: formatHour(end),
  };
}

// Décalage en jours par rapport à l'ouverture, pour voir chaque état avant l'heure
const PREVIEW_OFFSETS: Record<OpeningState, number> = {
  avant: -5,
  "jour-j": 0,
  apres: 1,
  fini: NEW_SHOP_DAYS + 1,
};

/**
 * `?ouverture=jour-j` : heure fictive qui produit l'état demandé. En développement
 * seulement ; en production, l'heure réelle est toujours rendue.
 */
export function previewTime(
  search: string,
  shop: OpeningSettings | null | undefined,
  now: number,
  production = process.env.NODE_ENV === "production",
): number {
  const wanted = new URLSearchParams(search).get("ouverture");
  const day = shop?.houmtSoukOpeningDate;
  if (production || !wanted || !Object.hasOwn(PREVIEW_OFFSETS, wanted) || !day) return now;
  // 00:00 à Tunis (UTC+1) : toujours avant l'heure de fermeture du jour J
  const midnight = Date.parse(`${day}T00:00:00+01:00`);
  return Number.isNaN(midnight) ? now : midnight + PREVIEW_OFFSETS[wanted as OpeningState] * DAY_MS;
}
