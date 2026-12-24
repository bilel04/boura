import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, ParseEnumPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { Shop } from '../common/shop';
import { ApiQuery, ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../users/entities/user.entity';
import { AvailabilityQueryDto, CloseDayDto, CreateSlotDto, DATE_PATTERN, SetSlotDayDto, SlotRangeDto, UpdateSlotDto } from './dto/slot.dto';
import { AvailableSlotDto, CalendarDayDto, ClosedDayDto, ClosedDayOrderDto, SlotDto, WeekSlotDto } from './dto/slot.response.dto';
import { DatePipe } from './date.pipe';
import { SlotsService } from './slots.service';

@Controller('slots')
export class SlotsPublicController {
  constructor(private readonly slots: SlotsService) {}

  @Public()
  @Get()
  @ApiOkResponse({ type: [AvailableSlotDto] })
  availability(@Query() query: AvailabilityQueryDto): Promise<AvailableSlotDto[]> {
    return this.slots.availability(query);
  }

  @Public()
  @Get('week')
  @ApiOkResponse({ type: [WeekSlotDto] })
  week(): Promise<WeekSlotDto[]> {
    return this.slots.week();
  }
}

@Controller('admin/slots')
@Roles(Role.ADMIN)
export class SlotsAdminController {
  constructor(private readonly slots: SlotsService) {}

  @Get()
  @ApiOkResponse({ type: [SlotDto] })
  list(): Promise<SlotDto[]> {
    return this.slots.list();
  }

  @Post()
  @ApiCreatedResponse({ type: SlotDto })
  create(@Body() dto: CreateSlotDto): Promise<SlotDto> {
    return this.slots.create(dto);
  }

  @Get('calendar')
  @ApiOkResponse({ type: [CalendarDayDto] })
  calendar(@Query() range: SlotRangeDto): Promise<CalendarDayDto[]> {
    return this.slots.calendar(range);
  }

  @Post('closures')
  @ApiCreatedResponse({ type: ClosedDayDto })
  closeDay(@Body() dto: CloseDayDto): Promise<ClosedDayDto> {
    return this.slots.closeDay(dto.date, dto.note, dto.shop);
  }

  /** Ce qu'il faut voir avant de fermer un jour, et tant qu'il reste fermé. */
  @Get('closures/:date/orders')
  @ApiOkResponse({ type: [ClosedDayOrderDto] })
  @ApiQuery({ name: 'shop', enum: Shop, enumName: 'Shop', required: false })
  dayOrders(
    @Param('date', new DatePipe(DATE_PATTERN)) date: string,
    @Query('shop', new ParseEnumPipe(Shop, { optional: true })) shop?: Shop,
  ): Promise<ClosedDayOrderDto[]> {
    return this.slots.dayOrders(date, shop);
  }

  @Delete('closures/:date')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  @ApiQuery({ name: 'shop', enum: Shop, enumName: 'Shop', required: false })
  reopenDay(
    @Param('date', new DatePipe(DATE_PATTERN)) date: string,
    @Query('shop', new ParseEnumPipe(Shop, { optional: true })) shop?: Shop,
  ): Promise<void> {
    return this.slots.reopenDay(date, shop);
  }

  @Patch(':id')
  @ApiOkResponse({ type: SlotDto })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateSlotDto): Promise<SlotDto> {
    return this.slots.update(id, dto);
  }

  @Put(':id/days/:date')
  @ApiOkResponse({ type: CalendarDayDto })
  setDay(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('date', new DatePipe(DATE_PATTERN)) date: string,
    @Body() dto: SetSlotDayDto,
  ): Promise<CalendarDayDto> {
    return this.slots.setDay(id, date, dto);
  }
}
