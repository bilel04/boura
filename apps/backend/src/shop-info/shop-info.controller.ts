import { Body, Controller, Get, Patch } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../users/entities/user.entity';
import { UpdateShopInfoDto } from './dto/update-shop-info.dto';
import { ShopInfo } from './shop-info.definitions';
import { ShopInfoService } from './shop-info.service';
import { ApiOkResponse } from '@nestjs/swagger';
import { ShopInfoDto } from './dto/shop-info.response.dto';

@Controller('shop-info')
export class ShopInfoPublicController {
  constructor(private readonly shopInfoService: ShopInfoService) {}

  @Public()
  @Get()
  @ApiOkResponse({ type: ShopInfoDto })
  get(): Promise<ShopInfo> {
    return this.shopInfoService.get();
  }
}

@Controller('admin/shop-info')
@Roles(Role.ADMIN)
export class ShopInfoAdminController {
  constructor(private readonly shopInfoService: ShopInfoService) {}

  @Get()
  @ApiOkResponse({ type: ShopInfoDto })
  get(): Promise<ShopInfo> {
    return this.shopInfoService.get();
  }

  @Patch()
  @ApiOkResponse({ type: ShopInfoDto })
  update(@Body() dto: UpdateShopInfoDto): Promise<ShopInfo> {
    return this.shopInfoService.update(dto);
  }
}
