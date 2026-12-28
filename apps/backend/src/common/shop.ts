import { Setting } from '../settings/entities/setting.entity';
import type { EntityManager } from 'typeorm';

/** Les deux boutiques : chacune a son atelier, ses créneaux et sa caisse. Le stock est commun. */
export enum Shop {
  MIDOUN = 'MIDOUN',
  HOUMT_SOUK = 'HOUMT_SOUK',
}

export const SHOPS = Object.values(Shop);

export const SHOP_NAMES: Record<Shop, string> = { [Shop.MIDOUN]: 'Midoun', [Shop.HOUMT_SOUK]: 'Houmt Souk' };

export const HOUMT_SOUK_ACTIVE_KEY = 'shop.houmtSoukActive';

/** Les boutiques proposées au public : Houmt Souk seulement une fois activée. */
export async function openShops(manager: EntityManager): Promise<Shop[]> {
  const row = await manager.findOne(Setting, { where: { key: HOUMT_SOUK_ACTIVE_KEY } });
  return row?.value === 'true' ? SHOPS : [Shop.MIDOUN];
}
