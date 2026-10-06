export type SettingKey = "popularityMinOrders" | "popularityWindowDays" | "newBadgeDays" | "sameDayCutoffHour";

export type SettingSource = "database" | "environment" | "default";

export interface Setting {
  key: SettingKey;
  group: "catalogue" | "livraison";
  value: number;
  source: SettingSource;
  /** Valeur appliquée si la valeur enregistrée est retirée. */
  fallbackValue: number;
  min: number;
  max: number;
}

export interface AdminSettings {
  settings: Setting[];
  /** Commandes comptées par le tri par popularité, avec la fenêtre et le seuil enregistrés. */
  popularity: { countedOrders: number; windowDays: number; minOrders: number };
}

/** `null` retire la valeur enregistrée et rétablit la valeur de repli. */
export type UpdateSettingsDto = Partial<Record<SettingKey, number | null>>;
