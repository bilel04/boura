import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role, User } from '../users/entities/user.entity';
import { CourierCashDto, CreateHandoverDto, HandoverDto } from './dto/handover.dto';
import { HandoversService } from './handovers.service';

@Controller('admin/cash-handovers')
@Roles(Role.ADMIN)
export class HandoversController {
  constructor(private readonly handovers: HandoversService) {}

  @Get('pending')
  @ApiOkResponse({ type: [CourierCashDto] })
  pending(): Promise<CourierCashDto[]> {
    return this.handovers.pending();
  }

  @Post()
  @ApiCreatedResponse({ type: HandoverDto })
  create(@Body() dto: CreateHandoverDto, @CurrentUser() user: User): Promise<HandoverDto> {
    return this.handovers.create(dto, user.id);
  }
}
