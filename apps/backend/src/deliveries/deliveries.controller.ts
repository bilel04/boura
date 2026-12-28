import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role, User } from '../users/entities/user.entity';
import { CourierService } from './courier.service';
import { CourierActionDto, CourierStopDto, CourierTourDto, DeliverDto, FailDeliveryDto } from './dto/courier.dto';
import { CourierLoadDto, SaveTourDto, TourDayDto, TourDaysQueryDto, ToursDto, ToursQueryDto } from './dto/tours.dto';
import { ToursService } from './tours.service';

@Controller('admin/tours')
@Roles(Role.ADMIN)
export class ToursController {
  constructor(private readonly tours: ToursService) {}

  @Get()
  @ApiOkResponse({ type: ToursDto })
  day(@Query() query: ToursQueryDto): Promise<ToursDto> {
    return this.tours.day(query.date, query.shop);
  }

  @Get('days')
  @ApiOkResponse({ type: [TourDayDto] })
  days(@Query() query: TourDaysQueryDto): Promise<TourDayDto[]> {
    return this.tours.days(query.from, query.shop);
  }

  @Put()
  @ApiOkResponse({ type: ToursDto })
  save(@Body() dto: SaveTourDto): Promise<ToursDto> {
    return this.tours.save(dto);
  }

  @Get('couriers/:id/load')
  @ApiOkResponse({ type: CourierLoadDto })
  load(@Param('id', ParseUUIDPipe) id: string): Promise<CourierLoadDto> {
    return this.tours.load(id);
  }
}

/** « Ma tournée » : le seul accès d'un livreur. */
@Controller('courier')
@Roles(Role.COURIER)
export class CourierController {
  constructor(private readonly courier: CourierService) {}

  @Get('tour')
  @ApiOkResponse({ type: CourierTourDto })
  tour(@CurrentUser() user: User): Promise<CourierTourDto> {
    return this.courier.tour(user.id);
  }

  @Post('deliveries/:id/depart')
  @ApiCreatedResponse({ type: CourierStopDto })
  depart(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CourierActionDto, @CurrentUser() user: User): Promise<CourierStopDto> {
    return this.courier.depart(user.id, id, dto);
  }

  @Post('deliveries/:id/deliver')
  @ApiCreatedResponse({ type: CourierStopDto })
  deliver(@Param('id', ParseUUIDPipe) id: string, @Body() dto: DeliverDto, @CurrentUser() user: User): Promise<CourierStopDto> {
    return this.courier.deliver(user.id, id, dto);
  }

  @Post('deliveries/:id/fail')
  @ApiCreatedResponse({ type: CourierStopDto })
  fail(@Param('id', ParseUUIDPipe) id: string, @Body() dto: FailDeliveryDto, @CurrentUser() user: User): Promise<CourierStopDto> {
    return this.courier.fail(user.id, id, dto);
  }
}
