import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Role } from '../users/entities/user.entity';
import { UpdateShopInfoDto } from './dto/update-shop-info.dto';
import { ShopInfo } from './shop-info.definitions';
import { ShopInfoService } from './shop-info.service';

@Controller('shop-info')
export class ShopInfoPublicController {
  constructor(private readonly shopInfoService: ShopInfoService) {}

  @Public()
  @Get()
  get(): Promise<ShopInfo> {
    return this.shopInfoService.get();
  }
}

@Controller('admin/shop-info')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class ShopInfoAdminController {
  constructor(private readonly shopInfoService: ShopInfoService) {}

  @Get()
  get(): Promise<ShopInfo> {
    return this.shopInfoService.get();
  }

  @Patch()
  update(@Body() dto: UpdateShopInfoDto): Promise<ShopInfo> {
    return this.shopInfoService.update(dto);
  }
}
