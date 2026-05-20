import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  CreateOrderPaymentDto,
  CreateDepositDto,
} from './dto/order-payments.dto';
import { OrderPaymentsService } from './order-payment.service';
import { Role } from 'src/users/entities/user.entity';

@Controller('admin/orders/:orderId/payments')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class OrderPaymentsController {
  constructor(private readonly paymentsService: OrderPaymentsService) {}

  // GET /admin/orders/:orderId/payments
  @Get()
  findByOrder(@Param('orderId', ParseUUIDPipe) orderId: string) {
    return this.paymentsService.findByOrder(orderId);
  }

  // POST /admin/orders/:orderId/payments
  @Post()
  recordPayment(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Body() dto: CreateOrderPaymentDto,
  ) {
    return this.paymentsService.recordPayment(orderId, dto);
  }

  // POST /admin/orders/:orderId/payments/deposit
  @Post('deposit')
  recordDeposit(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Body() dto: CreateDepositDto,
  ) {
    return this.paymentsService.recordDeposit(orderId, dto);
  }
}
