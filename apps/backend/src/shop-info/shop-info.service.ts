import { Shop } from '../common/shop';
import { DeliverySlot } from '../slots/entities/delivery-slot.entity';
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { Setting } from '../settings/entities/setting.entity';
import { UpdateShopInfoDto } from './dto/update-shop-info.dto';
import {
  SHOP_INFO_DEFAULTS,
  SHOP_INFO_KEYS,
  AdminShopInfo,
  ShopInfo,
  ShopInfoKey,
  shopInfoRowKey,
} from './shop-info.definitions';
import { normalizeTunisianPhone } from './phone';

@Injectable()
export class ShopInfoService {
  constructor(
    @InjectRepository(Setting)
    private readonly settingsRepository: Repository<Setting>,
  ) {}

  async get(): Promise<ShopInfo> {
    return this.resolve(await this.stored());
  }

  /** Comme `get`, avec l'origine de chaque valeur et les valeurs par défaut. */
  async getForAdmin(): Promise<AdminShopInfo> {
    const stored = await this.stored();
    const sources = Object.fromEntries(
      SHOP_INFO_KEYS.map((key) => [key, stored.has(key) ? 'database' : 'default']),
    ) as AdminShopInfo['sources'];
    return { ...this.resolve(stored), sources, defaults: { ...SHOP_INFO_DEFAULTS } };
  }

  /** Les valeurs enregistrées et non vides. */
  private async stored(): Promise<Map<ShopInfoKey, string>> {
    const rows = await this.settingsRepository.find({
      where: { key: In(SHOP_INFO_KEYS.map(shopInfoRowKey)) },
    });
    const values = new Map(rows.map((row) => [row.key, row.value]));
    return new Map(
      SHOP_INFO_KEYS.flatMap((key) => {
        const value = values.get(shopInfoRowKey(key))?.trim();
        return value ? [[key, value] as const] : [];
      }),
    );
  }

  private resolve(stored: Map<ShopInfoKey, string>): ShopInfo {
    const info = Object.fromEntries(
      SHOP_INFO_KEYS.map((key) => [key, stored.get(key) ?? SHOP_INFO_DEFAULTS[key]]),
    ) as ShopInfo;

    // Un numéro enregistré sans indicatif (avant la normalisation) est complété à la lecture
    return { ...info, phone: normalizeTunisianPhone(info.phone) ?? info.phone };
  }

  /** Écrit les champs présents ; `null` (ou vide) rétablit la valeur par défaut. */
  async update(dto: UpdateShopInfoDto): Promise<ShopInfo> {
    const next = { ...(await this.get()) };
    for (const key of SHOP_INFO_KEYS) {
      if (dto[key] !== undefined) next[key] = dto[key]?.trim() || SHOP_INFO_DEFAULTS[key];
    }
    // Heures au format HH:MM : l'ordre des chaînes est celui des heures. Contrôlées seulement
    // si l'une change : des heures déjà incohérentes ne bloquent pas les autres réglages
    const hoursSent = dto.houmtSoukOpeningStart !== undefined || dto.houmtSoukOpeningEnd !== undefined;
    if (hoursSent && next.houmtSoukOpeningEnd <= next.houmtSoukOpeningStart) {
      throw new BadRequestException('L’heure de fermeture du jour d’ouverture doit suivre l’heure d’ouverture');
    }
    // Le site ne propose pas une boutique sans adresse ni téléphone
    if (next.houmtSoukActive === 'true' && (!next.houmtSoukAddress || !next.houmtSoukPhone)) {
      throw new BadRequestException('Indiquez l’adresse et le téléphone de Houmt Souk avant de l’activer');
    }
    // Tout ou rien : un enregistrement interrompu ne laisse pas des réglages à moitié écrits
    await this.settingsRepository.manager.transaction(async (manager) => {
      for (const key of SHOP_INFO_KEYS) {
        const value = dto[key];
        if (value === undefined) continue;
        const rowKey = shopInfoRowKey(key);
        const clean = value?.trim();
        if (!clean) await manager.delete(Setting, { key: rowKey });
        else await manager.upsert(Setting, { key: rowKey, value: clean }, ['key']);
      }
      if (dto.houmtSoukActive === 'true') await this.activateHoumtSoukSlots(manager);
    });
    return this.get();
  }

  /** Activer la boutique active sa semaine type, sauf si quelqu'un a déjà choisi des créneaux. */
  private async activateHoumtSoukSlots(manager: EntityManager): Promise<void> {
    if (await manager.existsBy(DeliverySlot, { shop: Shop.HOUMT_SOUK, isActive: true })) return;
    await manager.update(DeliverySlot, { shop: Shop.HOUMT_SOUK }, { isActive: true });
  }
}
