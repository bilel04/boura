import type { Schemas } from "@boura/api-types";

export type SettingKey = Schemas["SettingKey"];
export type SettingSource = Schemas["SettingSource"];
export type Setting = Schemas["SettingViewDto"];
export type AdminSettings = Schemas["AdminSettingsDto"];
/** `null` retire la valeur enregistrée et rétablit la valeur de repli. */
export type UpdateSettingsDto = Schemas["UpdateSettingsDto"];
