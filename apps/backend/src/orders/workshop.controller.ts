import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../users/entities/user.entity';
import { WorkshopDayCountDto, WorkshopDayDto, WorkshopDaysQueryDto, WorkshopMoveDto, WorkshopOrderDto, WorkshopQueryDto } from './dto/workshop.dto';
import { WorkshopService, type WorkshopActor } from './workshop.service';

@Controller('admin/workshop')
@Roles(Role.ADMIN, Role.FLEURISTE)
export class WorkshopController {
  constructor(private readonly workshop: WorkshopService) {}

  @Get()
  @ApiOkResponse({ type: WorkshopDayDto })
  day(@Query() query: WorkshopQueryDto, @CurrentUser() user: WorkshopActor): Promise<WorkshopDayDto> {
    return this.workshop.day(user, query.date, query.shop);
  }

  @Get('days')
  @ApiOkResponse({ type: [WorkshopDayCountDto] })
  days(@Query() query: WorkshopDaysQueryDto, @CurrentUser() user: WorkshopActor): Promise<WorkshopDayCountDto[]> {
    return this.workshop.days(user, query.from, query.shop);
  }

  @Patch('orders/:id/status')
  @ApiOkResponse({ type: WorkshopOrderDto })
  move(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: WorkshopMoveDto,
    @CurrentUser() user: WorkshopActor,
  ): Promise<WorkshopOrderDto> {
    return this.workshop.move(user, id, dto.from, dto.status);
  }
}
