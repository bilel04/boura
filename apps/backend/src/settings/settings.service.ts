import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Setting } from './entities/setting.entity';
import {
  SETTING_DEFINITIONS,
  SETTING_KEYS,
  SettingDefinition,
  SettingGroup,
  SettingKey,
  SettingSource,
} from './settings.definitions';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { POPULARITY_ORDERS_COUNT_SQL, popularitySince } from '../bouquets/popularity';

export interface SettingView {
  key: SettingKey;
  group: SettingGroup;
  value: number;
  source: SettingSource;
  /** Valeur appliquée si l'override est retiré (variable d'environnement, sinon défaut). */
  fallbackValue: number;
  min: number;
  max: number;
}

export interface AdminSettings {
  settings: SettingView[];
  /** Commandes comptées par le tri par popularité, avec la fenêtre et le seuil actuels. */
  popularity: { countedOrders: number; windowDays: number; minOrders: number };
}

function parseInRange(raw: string | undefined | null, def: SettingDefinition): number | null {
  if (raw === undefined || raw === null || raw.trim() === '') return null;
  const value = Number(raw);
  return Number.isInteger(value) && value >= def.min && value <= def.max ? value : null;
}

/** Valeur sans la base : variable d'environnement valide, sinon défaut. */
function fallback(def: SettingDefinition): { value: number; source: SettingSource } {
  const fromEnv = parseInRange(process.env[def.env], def);
  return fromEnv === null
    ? { value: def.default, source: 'default' }
    : { value: fromEnv, source: 'environment' };
}

/**
 * Lecture et écriture des réglages métier. Aucune mise en cache : la valeur est
 * lue à chaque appel, un changement vaut dès la requête suivante (décision D7).
 */
@Injectable()
export class SettingsService {
  constructor(
    @InjectRepository(Setting)
    private readonly settingsRepository: Repository<Setting>,
  ) {}

  private async stored(): Promise<Map<string, string>> {
    const rows = await this.settingsRepository.find();
    return new Map(rows.map((row) => [row.key, row.value]));
  }

  private resolve(key: SettingKey, stored: Map<string, string>): SettingView {
    const def: SettingDefinition = SETTING_DEFINITIONS[key];
    const base = fallback(def);
    const fromDb = parseInRange(stored.get(key), def);
    return {
      key,
      group: def.group,
      value: fromDb ?? base.value,
      source: fromDb === null ? base.source : 'database',
      fallbackValue: base.value,
      min: def.min,
      max: def.max,
    };
  }

  async get(key: SettingKey): Promise<number> {
    return this.resolve(key, await this.stored()).value;
  }

  /** Toutes les valeurs en une seule lecture, pour les appels qui en utilisent plusieurs. */
  async getAll(): Promise<Record<SettingKey, number>> {
    const stored = await this.stored();
    return Object.fromEntries(
      SETTING_KEYS.map((key) => [key, this.resolve(key, stored).value]),
    ) as Record<SettingKey, number>;
  }

  /** Réglages lisibles sans authentification. */
  async getPublic(): Promise<Partial<Record<SettingKey, number>>> {
    const stored = await this.stored();
    const result: Partial<Record<SettingKey, number>> = {};
    for (const key of SETTING_KEYS) {
      if (SETTING_DEFINITIONS[key].public) result[key] = this.resolve(key, stored).value;
    }
    return result;
  }

  async getAdmin(): Promise<AdminSettings> {
    const stored = await this.stored();
    const settings = SETTING_KEYS.map((key) => this.resolve(key, stored));
    const byKey = Object.fromEntries(settings.map((s) => [s.key, s.value])) as Record<
      SettingKey,
      number
    >;

    const rows: { count: string }[] = await this.settingsRepository.query(
      POPULARITY_ORDERS_COUNT_SQL,
      [popularitySince(byKey.popularityWindowDays)],
    );
    return {
      settings,
      popularity: {
        countedOrders: Number(rows[0]?.count ?? 0),
        windowDays: byKey.popularityWindowDays,
        minOrders: byKey.popularityMinOrders,
      },
    };
  }

  /** Écrit les champs présents ; `null` retire l'override et rétablit la valeur de repli. */
  async update(dto: UpdateSettingsDto): Promise<AdminSettings> {
    for (const key of SETTING_KEYS) {
      const value = dto[key];
      if (value === undefined) continue;
      if (value === null) await this.settingsRepository.delete({ key });
      else await this.settingsRepository.upsert({ key, value: String(value) }, ['key']);
    }
    return this.getAdmin();
  }
}
