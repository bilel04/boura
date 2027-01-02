import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Query,
  ForbiddenException,
  ParseUUIDPipe,
  Headers,
} from '@nestjs/common';
import { OrderEntryService } from './order-entry.service';
import { OrderLifecycleService } from './order-lifecycle.service';
import { OrderQueriesService } from './order-queries.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrderCheckDto, VerifyOrderDto } from './dto/verify-order.dto';
import { LookupOrderDto, OrderLookupDto } from './dto/lookup-order.dto';
import { RescheduleOrderDto } from './dto/reschedule-order.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { WorkshopNoteDto } from './dto/workshop.dto';
import { Order, OrderStatus } from './entities/order.entity';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role, User } from '../users/entities/user.entity';
import { FindAllOrdersDto } from './dto/find-all-orders.dto';
import { CurrentUser } from 'src/auth/decorators/current-user.decorator';
import { CreateDraftOrderDto } from './dto/create-draft.dto';
import { ApplyDiscountDto } from './dto/apply-discount.dto';
import { ConfirmDraftWithItemsDto } from './dto/confirm-draft-with-items.dto';
import { CreateWalkInOrderDto } from './dto/create-walk-in-order.dto';
import { CashJournalService } from '../payments/cash-journal.service';
import { DailyPaymentsSummaryDto } from '../payments/dto/daily-payment.dto';
import { OrderingEnabledGuard } from '../common/ordering-enabled.guard';
import { RateLimit } from '../common/rate-limit/rate-limit';
import { TRACKING_TOKEN_HEADER } from '../common/tracking-token';
import { ApiCreatedResponse, ApiHeader, ApiOkResponse, ApiOperation, ApiParam, ApiQuery } from '@nestjs/swagger';
import { AdminOrderDto, PaginatedOrdersDto, PublicOrderDto } from './dto/order.response.dto';
import { toPublicOrder } from './public-order';
import { OrderMessageJob } from './order-message.job';
import { OrderMessagesDto } from './dto/order-messages.dto';

// ========================================
// ROUTES PUBLIQUES (Frontend Client)
// ========================================
@Controller('orders')
export class OrdersPublicController {
  constructor(
    private readonly orderQueries: OrderQueriesService,
    private readonly orderEntry: OrderEntryService,
  ) {}

  @Public()
  @UseGuards(OrderingEnabledGuard)
  @Post()
  @RateLimit('order')
  @HttpCode(HttpStatus.CREATED)
  @ApiCreatedResponse({ type: PublicOrderDto })
  async create(@Body() createOrderDto: CreateOrderDto): Promise<PublicOrderDto> {
    return toPublicOrder(await this.orderEntry.create(createOrderDto));
  }

  @Public()
  @Get('number/:orderNumber')
  @ApiOperation({
    summary: 'Récupérer une commande (sécurisé avec token)',
    description: 'Nécessite le numéro de commande ET le token de vérification',
  })
  @ApiParam({
    name: 'orderNumber',
    description: 'Numéro de commande',
    example: 'BOU-20220404-768',
  })
  @ApiHeader({
    name: TRACKING_TOKEN_HEADER,
    description: 'Token de vérification (reçu par email)',
    required: true,
  })
  @ApiOkResponse({ type: PublicOrderDto })
  async findByOrderNumber(
    @Param('orderNumber') orderNumber: string,
    @Headers(TRACKING_TOKEN_HEADER) token: string,
  ) {
    if (!token) {
      throw new ForbiddenException(
        'Token de vérification requis. Vérifiez votre email de confirmation.',
      );
    }

    const order = await this.orderQueries.findByOrderNumberWithToken(
      orderNumber,
      token,
    );

    if (!order) {
      throw new NotFoundException(
        `Commande avec le numéro ${orderNumber} introuvable`,
      );
    }

    return order;
  }

  @Public()
  @Post('lookup')
  @HttpCode(HttpStatus.OK)
  @RateLimit('order')
  @ApiOperation({ summary: 'Commande déjà reçue pour un envoi, sans en créer' })
  @ApiOkResponse({ type: OrderLookupDto })
  lookup(@Body() { clientRequestId, email }: LookupOrderDto): Promise<OrderLookupDto> {
    return this.orderQueries.findSubmitted(clientRequestId, email);
  }

  // En POST : l'adresse e-mail ne reste pas dans l'URL ni dans les journaux
  @Public()
  @Post('verify')
  @HttpCode(HttpStatus.OK)
  @RateLimit('order')
  @ApiOperation({ summary: 'Statut et date d’une commande, par numéro et email' })
  @ApiOkResponse({ type: OrderCheckDto })
  async verifyOrder(@Body() { orderNumber, email }: VerifyOrderDto): Promise<OrderCheckDto> {
    const order = await this.orderQueries.checkByNumberAndEmail(orderNumber, email);

    if (!order) {
      throw new NotFoundException('Commande introuvable avec ces informations');
    }

    return order;
  }
}

// ========================================
// ROUTES ADMIN (Backoffice)
// ========================================
@Controller('admin/orders')
@Roles(Role.ADMIN)
export class OrdersAdminController {
  constructor(
    private readonly orderQueries: OrderQueriesService,
    private readonly orderLifecycle: OrderLifecycleService,
    private readonly orderEntry: OrderEntryService,
    private readonly cashJournal: CashJournalService,
    private readonly orderMessages: OrderMessageJob,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Liste paginée des commandes avec filtres' })
  @ApiQuery({ name: 'status', enum: OrderStatus, required: false })
  @ApiQuery({
    name: 'search',
    required: false,
    description: 'Numéro, email ou nom client',
  })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiOkResponse({ type: PaginatedOrdersDto })
  findAllPaginatedOrders(@Query() dto: FindAllOrdersDto) {
    return this.orderQueries.findAllPaginated(dto);
  }

  /**
   * GET /admin/orders/daily-payments
   * GET /admin/orders/daily-payments?date=2026-05-02
   *
   * Retourne les paiements du jour J (ou d'une date spécifique)
   */
  @Get('daily-payments')
  @ApiOkResponse({ type: DailyPaymentsSummaryDto })
  async getDailyPayments(
    @Query('date') date?: string,
  ): Promise<DailyPaymentsSummaryDto> {
    return this.cashJournal.getDailyPayments(date);
  }

  @Get(':id')
  @ApiOkResponse({ type: AdminOrderDto })
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<Order> {
    return this.orderQueries.findOne(id);
  }

  /** Les textes à envoyer soi-même à un client sans adresse e-mail. */
  @Get(':id/messages')
  @ApiOkResponse({ type: OrderMessagesDto })
  messages(@Param('id', ParseUUIDPipe) id: string): Promise<OrderMessagesDto> {
    return this.orderMessages.preview(id);
  }

  @Patch(':id/status')
  @ApiOkResponse({ type: AdminOrderDto })
  async updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateStatusDto: UpdateStatusDto,
    @CurrentUser() user: User,
  ): Promise<Order> {
    return this.orderLifecycle.updateStatus(id, updateStatusDto, user.id);
  }

  @Patch(':id/workshop-note')
  @ApiOkResponse({ type: AdminOrderDto })
  setWorkshopNote(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: WorkshopNoteDto,
  ): Promise<Order> {
    return this.orderLifecycle.setWorkshopNote(id, dto.note);
  }

  @Patch(':id/schedule')
  @ApiOkResponse({ type: AdminOrderDto })
  reschedule(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RescheduleOrderDto,
  ): Promise<Order> {
    return this.orderLifecycle.reschedule(id, dto);
  }

  // POST /admin/orders/:id/discount
  @Post(':id/discount')
  @ApiCreatedResponse({ type: AdminOrderDto })
  applyDiscount(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApplyDiscountDto,
  ) {
    return this.orderLifecycle.applyDiscount(id, dto);
  }

  @Post('draft')
  @ApiCreatedResponse({ type: AdminOrderDto })
  createDraft(@Body() dto: CreateDraftOrderDto, @CurrentUser('id') user: User) {
    return this.orderEntry.createDraft(dto, user.id);
  }

  @Post('walk-in')
  @ApiCreatedResponse({ type: AdminOrderDto })
  createWalkIn(
    @Body() dto: CreateWalkInOrderDto,
    @CurrentUser('id') user: User,
  ) {
    return this.orderEntry.createWalkIn(dto, user.id);
  }

  @Post(':id/confirm-with-items')
  @ApiCreatedResponse({ type: AdminOrderDto })
  confirmDraftWithItems(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConfirmDraftWithItemsDto,
    @CurrentUser() user: User,
  ) {
    return this.orderEntry.confirmDraftWithItems(id, dto, user.id);
  }
}
