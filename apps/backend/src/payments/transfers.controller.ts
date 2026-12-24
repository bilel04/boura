import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Headers } from '@nestjs/common';
import { TRACKING_TOKEN_HEADER } from '../common/tracking-token';
import { ApiCreatedResponse, ApiHeader, ApiNoContentResponse, ApiOkResponse } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { RateLimit } from '../common/rate-limit/rate-limit';
import { Role, User } from '../users/entities/user.entity';
import { CollectTransferDto, DeclareTransferDto, OrderPaymentInfoDto, RejectTransferDto, TransferDto } from './dto/transfer.dto';
import { TransfersService } from './transfers.service';

// Le lien de suivi fait foi : ni compte, ni interrupteur des commandes, une commande passée se paie toujours
@Controller('orders/number/:orderNumber')
export class OrderPaymentLinkController {
  constructor(private readonly transfers: TransfersService) {}

  @Public()
  @Get('payment')
  @ApiHeader({ name: TRACKING_TOKEN_HEADER, required: true })
  @ApiOkResponse({ type: OrderPaymentInfoDto })
  info(@Param('orderNumber') orderNumber: string, @Headers(TRACKING_TOKEN_HEADER) token: string): Promise<OrderPaymentInfoDto> {
    return this.transfers.paymentInfo(orderNumber, token);
  }

  @Public()
  @Post('transfer')
  @RateLimit('order')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  declare(@Param('orderNumber') orderNumber: string, @Body() dto: DeclareTransferDto): Promise<void> {
    return this.transfers.declare(orderNumber, dto);
  }
}

/** La référence n'est lisible que d'ici, par le seul rôle Admin. */
@Controller('admin/orders/:orderId/transfers')
@Roles(Role.ADMIN)
export class OrderTransfersController {
  constructor(private readonly transfers: TransfersService) {}

  @Get()
  @ApiOkResponse({ type: [TransferDto] })
  findByOrder(@Param('orderId', ParseUUIDPipe) orderId: string): Promise<TransferDto[]> {
    return this.transfers.findByOrder(orderId);
  }

  @Post(':transferId/collect')
  @ApiCreatedResponse({ type: TransferDto })
  collect(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Param('transferId', ParseUUIDPipe) transferId: string,
    @Body() dto: CollectTransferDto,
    @CurrentUser() user: User,
  ): Promise<TransferDto> {
    return this.transfers.collect(orderId, transferId, dto, user.id);
  }

  @Post(':transferId/reject')
  @ApiCreatedResponse({ type: TransferDto })
  reject(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Param('transferId', ParseUUIDPipe) transferId: string,
    @Body() dto: RejectTransferDto,
    @CurrentUser() user: User,
  ): Promise<TransferDto> {
    return this.transfers.reject(orderId, transferId, dto.reason, user.id);
  }
}
