import { ApiProperty } from '@nestjs/swagger';
import { SHOP_INFO_KEYS, ShopInfo, ShopInfoSource } from '../shop-info.definitions';
import { ShopInfoDto } from './shop-info.response.dto';

/** Les coordonnées, avec l'origine de chaque valeur : l'admin distingue une saisie d'un défaut. */
export class AdminShopInfoDto extends ShopInfoDto {
  @ApiProperty({
    type: 'object',
    properties: Object.fromEntries(SHOP_INFO_KEYS.map((key) => [key, { type: 'string', enum: ['database', 'default'] }])),
    required: [...SHOP_INFO_KEYS],
  })
  sources!: Record<keyof ShopInfo, ShopInfoSource>;

  @ApiProperty({ type: ShopInfoDto })
  defaults!: ShopInfoDto;
}
