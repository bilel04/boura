import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { Role, User } from 'src/users/entities/user.entity';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { NotificationsService } from './notifications.service';

@Controller('admin/notifications')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get('inbox')
  inbox(@CurrentUser() user: User) {
    return this.notificationsService.inbox(user.id);
  }

  // Notifications non lues pour les consommateurs existants
  @Get()
  findUnread(@CurrentUser() user: User) {
    return this.notificationsService.findUnreadForAdmin(user?.id);
  }

  // Badge count — polled par le front si le WS est indisponible
  @Get('count')
  countUnread(@CurrentUser() user: User) {
    return this.notificationsService.countUnread(user?.id);
  }

  // Marquer une notif comme lue
  @Patch(':id/read')
  markAsRead(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ) {
    return this.notificationsService.markAsRead(id, user?.id);
  }

  // Tout marquer comme lu
  @Patch('read-all')
  markAllAsRead(@CurrentUser() user: User) {
    return this.notificationsService.markAllAsRead(user?.id);
  }
}
