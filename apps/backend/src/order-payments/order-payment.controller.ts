import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';

import { Roles } from '../auth/decorators/roles.decorator';
import {
  CreateOrderPaymentDto,
  CreateDepositDto,
} from './dto/order-payments.dto';
import { OrderPaymentsService } from './order-payment.service';
import { Role } from 'src/users/entities/user.entity';
import { ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger';
import { OrderPaymentDto } from './dto/order-payment.response.dto';

@Controller('admin/orders/:orderId/payments')
@Roles(Role.ADMIN)
export class OrderPaymentsController {
  constructor(private readonly paymentsService: OrderPaymentsService) {}

  // GET /admin/orders/:orderId/payments
  @Get()
  @ApiOkResponse({ type: [OrderPaymentDto] })
  findByOrder(@Param('orderId', ParseUUIDPipe) orderId: string) {
    return this.paymentsService.findByOrder(orderId);
  }

  // POST /admin/orders/:orderId/payments
  @Post()
  @ApiCreatedResponse({ type: OrderPaymentDto })
  recordPayment(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Body() dto: CreateOrderPaymentDto,
  ) {
    return this.paymentsService.recordPayment(orderId, dto);
  }

  // POST /admin/orders/:orderId/payments/deposit
  @Post('deposit')
  @ApiCreatedResponse({ type: OrderPaymentDto })
  recordDeposit(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Body() dto: CreateDepositDto,
  ) {
    return this.paymentsService.recordDeposit(orderId, dto);
  }
}
