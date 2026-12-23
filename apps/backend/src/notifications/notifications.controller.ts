import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
} from '@nestjs/common';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { Role, User } from 'src/users/entities/user.entity';
import { Roles } from '../auth/decorators/roles.decorator';
import { NotificationsService } from './notifications.service';
import { ApiOkResponse } from '@nestjs/swagger';
import { InboxNotificationDto, NotificationDto } from './dto/notification.response.dto';

@Controller('admin/notifications')
@Roles(Role.ADMIN)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get('inbox')
  @ApiOkResponse({ type: [InboxNotificationDto] })
  inbox(@CurrentUser() user: User) {
    return this.notificationsService.inbox(user.id);
  }

  // Notifications non lues pour les consommateurs existants
  @Get()
  @ApiOkResponse({ type: [NotificationDto] })
  findUnread(@CurrentUser() user: User) {
    return this.notificationsService.findUnreadForAdmin(user?.id);
  }

  // Badge count — polled par le front si le WS est indisponible
  @Get('count')
  @ApiOkResponse({ schema: { type: 'integer' } })
  countUnread(@CurrentUser() user: User) {
    return this.notificationsService.countUnread(user?.id);
  }

  // Marquer une notif comme lue
  @Patch(':id/read')
  @ApiOkResponse({ description: 'Sans contenu' })
  markAsRead(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: User,
  ) {
    return this.notificationsService.markAsRead(id, user?.id);
  }

  // Tout marquer comme lu
  @Patch('read-all')
  @ApiOkResponse({ description: 'Sans contenu' })
  markAllAsRead(@CurrentUser() user: User) {
    return this.notificationsService.markAllAsRead(user?.id);
  }
}
