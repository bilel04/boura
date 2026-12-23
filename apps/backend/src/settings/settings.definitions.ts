import {
  DEFAULT_POPULARITY_MIN_ORDERS,
  DEFAULT_POPULARITY_WINDOW_DAYS,
} from '../bouquets/popularity';
import { DEFAULT_SAME_DAY_CUTOFF_HOUR } from '../bouquets/same-day';

export type SettingGroup = 'catalogue' | 'livraison';
export type SettingSource = 'database' | 'environment' | 'default';

export interface SettingDefinition {
  group: SettingGroup;
  /** Variable d'environnement de repli, quand la base n'a pas de valeur. */
  env: string;
  default: number;
  min: number;
  max: number;
  /** Lisible sans authentification (le client en a besoin). */
  public: boolean;
}

/**
 * Seule liste des réglages : ajouter une entrée suffit à l'exposer. L'ordre de
 * résolution est base, puis variable d'environnement, puis défaut ; une valeur
 * invalide ou hors bornes à un niveau est ignorée au profit du suivant.
 */
export const SETTING_DEFINITIONS = {
  popularityMinOrders: {
    group: 'catalogue',
    env: 'POPULARITY_MIN_ORDERS',
    default: DEFAULT_POPULARITY_MIN_ORDERS,
    min: 0,
    max: 10_000,
    public: false,
  },
  popularityWindowDays: {
    group: 'catalogue',
    env: 'POPULARITY_WINDOW_DAYS',
    default: DEFAULT_POPULARITY_WINDOW_DAYS,
    min: 1,
    max: 365,
    public: false,
  },
  newBadgeDays: {
    group: 'catalogue',
    env: 'NEW_BADGE_DAYS',
    default: 30,
    min: 0,
    max: 365,
    public: true,
  },
  sameDayCutoffHour: {
    group: 'livraison',
    env: 'SAME_DAY_CUTOFF_HOUR',
    default: DEFAULT_SAME_DAY_CUTOFF_HOUR,
    min: 0,
    max: 23,
    public: false,
  },
  prepHours: {
    group: 'livraison',
    env: 'PREP_HOURS',
    default: 3,
    min: 0,
    max: 168,
    public: true,
  },
  paymentHours: {
    group: 'livraison',
    env: 'PAYMENT_HOURS',
    default: 48,
    min: 2,
    max: 720,
    public: false,
  },
  bookingHorizonDays: {
    group: 'livraison',
    env: 'BOOKING_HORIZON_DAYS',
    default: 60,
    min: 1,
    max: 365,
    public: true,
  },
} as const satisfies Record<string, SettingDefinition>;

export type SettingKey = keyof typeof SETTING_DEFINITIONS;

export const SETTING_KEYS = Object.keys(SETTING_DEFINITIONS) as SettingKey[];
