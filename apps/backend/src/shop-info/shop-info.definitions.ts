/**
 * Coordonnées de la boutique, modifiables depuis l'admin. Stockées dans la table
 * `settings` sous la clé `shop.<champ>` ; sans ligne, la valeur par défaut vaut.
 */
export const SHOP_INFO_DEFAULTS = {
  phone: '+216 27 273 760',
  email: 'contact@boura.tn',
  address: 'Midoun Center, Midoun\nDjerba, Tunisie',
  hours: 'Lundi - Samedi : 9h - 18h\nDimanche : 10h - 18h',
  instagram: 'https://www.instagram.com/boura_by_cha',
  facebook: 'https://www.facebook.com/EntretienJardinVentePlanteDecor',
  // Seconde boutique : absente du site tant qu'elle n'est pas activée
  houmtSoukActive: 'false',
  houmtSoukAddress: '',
  houmtSoukPhone: '',
  houmtSoukHours: '',
  // Jour de l'ouverture et heures de ce jour-là, à l'heure de Tunis
  houmtSoukOpeningDate: '2027-01-10',
  houmtSoukOpeningStart: '11:00',
  houmtSoukOpeningEnd: '17:00',
} as const;

export type ShopInfoKey = keyof typeof SHOP_INFO_DEFAULTS;
export type ShopInfo = Record<ShopInfoKey, string>;
export type ShopInfoSource = 'database' | 'default';
export type AdminShopInfo = ShopInfo & { sources: Record<ShopInfoKey, ShopInfoSource>; defaults: ShopInfo };

export const SHOP_INFO_KEYS = Object.keys(SHOP_INFO_DEFAULTS) as ShopInfoKey[];

export const shopInfoRowKey = (key: ShopInfoKey) => `shop.${key}`;
