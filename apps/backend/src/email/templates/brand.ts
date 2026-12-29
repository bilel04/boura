import { ConfigService } from '@nestjs/config';
import { primaryOrigin } from '../../common/origins';
import { SHOP_INFO_DEFAULTS, ShopInfo } from '../../shop-info/shop-info.definitions';
import type { Contact } from './layout';

/** Ce que chaque e-mail tire de la configuration et des réglages de la boutique. */
export interface Brand {
  /** Sans barre finale. */
  imagesUrl: string;
  contact: Contact;
}

export const emailBrand = (config: ConfigService, shopInfo: ShopInfo): Brand => ({
  imagesUrl: `${primaryOrigin(config.get<string>('FRONTEND_CLIENT_URL'))}/email`,
  contact: {
    phone: shopInfo.phone || SHOP_INFO_DEFAULTS.phone,
    email: shopInfo.email || SHOP_INFO_DEFAULTS.email,
  },
});
