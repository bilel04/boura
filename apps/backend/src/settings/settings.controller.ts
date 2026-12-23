import { Body, Controller, Get, Patch } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../users/entities/user.entity';
import { AdminSettings, SettingsService } from './settings.service';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { SettingKey } from './settings.definitions';

// ========================================
// ROUTE PUBLIQUE (Frontend Client)
// ========================================
@Controller('settings')
export class SettingsPublicController {
  constructor(private readonly settingsService: SettingsService) {}

  @Public()
  @Get()
  getPublic(): Promise<Partial<Record<SettingKey, number>>> {
    return this.settingsService.getPublic();
  }
}

// ========================================
// ROUTES ADMIN (Backoffice)
// ========================================
@Controller('admin/settings')
@Roles(Role.ADMIN)
export class SettingsAdminController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  getAdmin(): Promise<AdminSettings> {
    return this.settingsService.getAdmin();
  }

  @Patch()
  update(@Body() dto: UpdateSettingsDto): Promise<AdminSettings> {
    return this.settingsService.update(dto);
  }
}
