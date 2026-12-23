import { Body, Controller, Get, Param, ParseUUIDPipe, Post, HttpCode, HttpStatus } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { CreateRefundDto, VoidRefundDto, CloseRefundDto } from './dto/refund.dto';
import { RefundDto } from './dto/refund.response.dto';
import { toRefundDto } from './to-refund-dto';

import { Roles } from '../auth/decorators/roles.decorator';
import {
  CreateOrderPaymentDto,
  CreateDepositDto,
} from './dto/order-payments.dto';
import { PaymentsService } from './payments.service';
import { Role } from 'src/users/entities/user.entity';
import { ApiCreatedResponse, ApiOkResponse, ApiNoContentResponse } from '@nestjs/swagger';
import { OrderPaymentDto } from './dto/order-payment.response.dto';

@Controller('admin/orders/:orderId/payments')
@Roles(Role.ADMIN)
export class OrderPaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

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
    @CurrentUser() user: User,
  ) {
    return this.paymentsService.recordPayment(orderId, dto, user.id);
  }

  // POST /admin/orders/:orderId/payments/deposit
  @Post('deposit')
  @ApiCreatedResponse({ type: OrderPaymentDto })
  recordDeposit(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Body() dto: CreateDepositDto,
    @CurrentUser() user: User,
  ) {
    return this.paymentsService.recordDeposit(orderId, dto, user.id);
  }
}

@Controller('admin/orders/:orderId/refunds')
@Roles(Role.ADMIN)
export class OrderRefundsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get()
  @ApiOkResponse({ type: [RefundDto] })
  async findByOrder(@Param('orderId', ParseUUIDPipe) orderId: string): Promise<RefundDto[]> {
    return (await this.paymentsService.findRefunds(orderId)).map(toRefundDto);
  }

  @Post()
  @ApiCreatedResponse({ type: RefundDto })
  async refund(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Body() dto: CreateRefundDto,
    @CurrentUser() user: User,
  ): Promise<RefundDto> {
    return toRefundDto(await this.paymentsService.refund(orderId, dto, user.id));
  }

  @Post(':refundId/void')
  @ApiCreatedResponse({ type: RefundDto })
  async voidRefund(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Param('refundId', ParseUUIDPipe) refundId: string,
    @Body() dto: VoidRefundDto,
    @CurrentUser() user: User,
  ): Promise<RefundDto> {
    return toRefundDto(await this.paymentsService.voidRefund(orderId, refundId, dto.reason, user.id));
  }

  @Post('close')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async close(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Body() dto: CloseRefundDto,
    @CurrentUser() user: User,
  ): Promise<void> {
    await this.paymentsService.closeRefund(orderId, dto.reason, user.id);
  }
}
