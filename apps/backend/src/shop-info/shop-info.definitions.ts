/**
 * Coordonnées de la boutique, modifiables depuis l'admin. Stockées dans la table
 * `settings` sous la clé `shop.<champ>` ; sans ligne, la valeur par défaut vaut.
 */
export const SHOP_INFO_DEFAULTS = {
  openingAnnouncement: 'Boura 2 ouvre fin décembre.',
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
} as const;

export type ShopInfoKey = keyof typeof SHOP_INFO_DEFAULTS;
export type ShopInfo = Record<ShopInfoKey, string>;

export const SHOP_INFO_KEYS = Object.keys(SHOP_INFO_DEFAULTS) as ShopInfoKey[];

export const shopInfoRowKey = (key: ShopInfoKey) => `shop.${key}`;
