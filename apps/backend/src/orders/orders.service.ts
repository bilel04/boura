import { shopDay, utcStartOfShopDaySql } from '../common/shop-day';
import { primaryOrigin } from '../common/origins';
import {
  BadRequestException,
  Injectable,
  ConflictException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { DeliveryZonesService } from 'src/delivery-zones/delivery-zones.service';
import { EmailService } from 'src/email/email.service';
import {
  LOW_STOCK_EVENT,
  LowStockEvent,
} from 'src/notifications/events/low-stock.event';
import {
  ORDER_CANCELLED_EVENT,
  OrderCancelledEvent,
} from 'src/notifications/events/order-cancelled.event';
import {
  DRAFT_ORDER_CONFIRMED_EVENT,
  DraftOrderConfirmedEvent,
} from 'src/notifications/events/order-confirmed.event';
import {
  ORDER_CREATED_EVENT,
  OrderCreatedEvent,
} from 'src/notifications/events/order-created.event';
import {
  MovementType,
  StockMovement,
} from 'src/products/entities/stock-movements/stock-movements.entity';
import { Between, DataSource, EntityManager, In, Repository } from 'typeorm';
import { BouquetComposition } from '../bouquets/entities/bouquet-composition.entity';
import { Bouquet, BouquetStatus } from '../bouquets/entities/bouquet.entity';
import { Category } from '../categories/entities/category.entity';
import { Product } from '../products/entities/product.entity';
import { ApplyDiscountDto } from './dto/apply-discount.dto';
import { CreateDraftOrderDto } from './dto/create-draft.dto';
import {
  CreateOrderDto,
  CustomCompositionItemDto,
  SaveBouquetDto,
} from './dto/create-order.dto';
import { ConfirmDraftWithItemsDto } from './dto/confirm-draft-with-items.dto';
import { CreateWalkInOrderDto } from './dto/create-walk-in-order.dto';
import { FindAllOrdersDto } from './dto/find-all-orders.dto';
import { PaginatedResponseDto } from './dto/paginated-orders.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { OrderItem, ProductType } from './entities/order-item.entity';
import {
  OrderPayment,
  PaymentMethod,
  PaymentType,
} from './entities/order-payment.entity';
import {
  DeliveryType,
  Order,
  OrderSource,
  OrderStatus,
  type OrderStatusEvent,
} from './entities/order.entity';
import { PaymentStatus } from './enums/payment-status.enum';
import {
  DailyPaymentItemDto,
  DailyPaymentsSummaryDto,
} from './dto/daily-payment.dto';

/** Ce que le client peut voir : les notes et l'auteur restent au back-office. */
function toPublicOrder(order: Order | null): Order | null {
  if (!order) return null;
  delete order.notes;
  delete order.discountNotes;
  delete order.createdBy;
  return order;
}

function createStatusEvent(status: OrderStatus, notes?: string): OrderStatusEvent {
  const note = notes?.trim();
  return {
    status,
    changedAt: new Date().toISOString(),
    ...(note ? { note } : {}),
  };
}
import { restoreRestockedBouquets } from '../bouquets/restock';
import { uniqueBouquetSlug } from '../bouquets/unique-slug';

// `reference_type` des mouvements de stock liés à une commande
const ORDER_STOCK_REFERENCE = 'ORDER';

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  // Transitions autorisées par statut
  private readonly ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
    [OrderStatus.DRAFT]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
    [OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
    [OrderStatus.CONFIRMED]: [OrderStatus.PREPARING, OrderStatus.CANCELLED],
    [OrderStatus.PREPARING]: [OrderStatus.READY, OrderStatus.CANCELLED],
    [OrderStatus.READY]: [OrderStatus.DELIVERED, OrderStatus.CANCELLED],
    [OrderStatus.DELIVERED]: [],
    [OrderStatus.CANCELLED]: [],
  };

  constructor(
    @InjectRepository(Order)
    private readonly ordersRepository: Repository<Order>,
    private readonly deliveryZonesService: DeliveryZonesService,
    private readonly dataSource: DataSource,
    private readonly eventEmitter: EventEmitter2,
    @InjectRepository(OrderPayment)
    private readonly orderPaymentsRepository: Repository<OrderPayment>,
    private readonly emailService: EmailService,
    private readonly configService: ConfigService,
  ) {}

  async findAllPaginated(
    dto: FindAllOrdersDto,
  ): Promise<PaginatedResponseDto<Order>> {
    const {
      status,
      paymentStatus,
      search,
      deliveryDateFrom,
      deliveryDateTo,
      page = 1,
      limit = 10,
    } = dto;
    const skip = (page - 1) * limit;

    const qb = this.ordersRepository
      .createQueryBuilder('order')
      .leftJoinAndSelect('order.items', 'items')
      .orderBy('order.createdAt', 'DESC')
      .skip(skip)
      .take(limit);

    if (status) {
      qb.andWhere('order.status = :status', { status });
    }

    if (paymentStatus) {
      qb.andWhere('order.paymentStatus = :paymentStatus', { paymentStatus });
    }

    if (deliveryDateFrom) {
      qb.andWhere('order.deliveryDate >= :deliveryDateFrom', {
        deliveryDateFrom,
      });
    }

    if (deliveryDateTo) {
      qb.andWhere('order.deliveryDate <= :deliveryDateTo', { deliveryDateTo });
    }

    if (search?.trim()) {
      qb.andWhere(
        '(order.orderNumber ILIKE :search OR order.customerEmail ILIKE :search OR order.customerName ILIKE :search)',
        { search: `%${search.trim()}%` },
      );
    }

    const [data, total] = await qb.getManyAndCount();

    return new PaginatedResponseDto(data, total, page, limit);
  }

  async findOne(id: string): Promise<Order> {
    const order = await this.ordersRepository
      .createQueryBuilder('order')
      .addSelect('order.statusHistory')
      .leftJoinAndSelect('order.items', 'items')
      .where('order.id = :id', { id })
      .getOne();

    if (!order) {
      throw new NotFoundException(`Commande avec ID ${id} introuvable`);
    }

    return order;
  }

  async findByOrderNumberWithToken(
    orderNumber: string,
    verificationToken: string,
  ): Promise<Order | null> {
    const order = await this.ordersRepository.findOne({
      where: {
        orderNumber: orderNumber,
        verificationToken: verificationToken,
      },
      relations: ['items'],
    });
    return toPublicOrder(order);
  }

  /**
   * Récupérer commande par numéro + email (ALTERNATIVE)
   */
  async findByOrderNumberAndEmail(
    orderNumber: string,
    email: string,
  ): Promise<Order | null> {
    const order = await this.ordersRepository.findOne({
      where: {
        orderNumber: orderNumber,
        customerEmail: email.toLowerCase().trim(),
      },
      relations: ['items'],
    });
    return toPublicOrder(order);
  }

  async create(createOrderDto: CreateOrderDto): Promise<Order> {
    return this.dataSource.transaction(async (manager) => {
      let deliveryPrice = 0;
      if (createOrderDto.deliveryType === DeliveryType.LIVRAISON) {
        if (!createOrderDto.deliveryZone) {
          throw new BadRequestException('La zone de livraison est requise');
        }

        deliveryPrice = await this.deliveryZonesService.calculateDeliveryPrice(
          createOrderDto.deliveryZone,
        );
      }

      const bouquetIds = createOrderDto.items.flatMap(item => item.bouquetId ? [item.bouquetId] : []);
      const productIds = createOrderDto.items.flatMap(item =>
        item.customComposition?.map(component => component.productId) ?? [],
      );
      const bouquets = bouquetIds.length ? await manager.find(Bouquet, {
        where: { id: In(bouquetIds), status: BouquetStatus.AVAILABLE },
        relations: ['compositions', 'compositions.product'],
      }) : [];
      const products = productIds.length ? await manager.find(Product, {
        where: { id: In(productIds), isAvailable: true },
      }) : [];
      const bouquetMap = new Map(bouquets.map(bouquet => [bouquet.id, bouquet]));
      const productMap = new Map(products.map(product => [product.id, product]));
      const demand = new Map<string, number>();
      const checkStock = (product: Product, quantity: number) => {
        const required = (demand.get(product.id) ?? 0) + quantity;
        if (required > product.stockQuantity) {
          throw new BadRequestException(`Stock insuffisant pour ${product.name}`);
        }
        demand.set(product.id, required);
      };

      const lines = createOrderDto.items.map(item => {
        let price = 0;
        let name = item.bouquetName;
        let composition: CustomCompositionItemDto[] | undefined;
        if (item.productType === ProductType.BOUQUET) {
          const bouquet = bouquetMap.get(item.bouquetId!);
          if (!bouquet || (bouquet.price == null && !bouquet.compositions.length)) {
            throw new BadRequestException('Ce bouquet est indisponible');
          }
          price = bouquet.calculated_price;
          name = bouquet.name;
          for (const part of bouquet.compositions) checkStock(part.product, part.quantity * item.quantity);
        } else {
          composition = (item.customComposition ?? []).map(part => {
            const product = productMap.get(part.productId);
            if (!product) throw new BadRequestException('Un composant est indisponible');
            checkStock(product, part.quantity * item.quantity);
            price += Number(product.price) * part.quantity;
            return { productId: product.id, productName: product.name, quantity: part.quantity, unitPrice: Number(product.price) };
          });
        }
        const unitPrice = Number(price.toFixed(2));
        if (unitPrice !== item.unitPrice) {
          throw new ConflictException('Le prix a changé. Vérifiez le nouveau total avant de confirmer.');
        }
        return manager.create(OrderItem, {
          productType: item.productType, bouquetId: item.productType === ProductType.BOUQUET ? item.bouquetId : undefined,
          bouquetName: name, bouquetImage: item.bouquetImage, customComposition: composition,
          quantity: item.quantity, unitPrice, subtotal: unitPrice * item.quantity,
        });
      });
      const totalAmount = lines.reduce((sum, line) => sum + line.subtotal, 0);

      // 2. Créer la commande
      const order = manager.create(Order, {
        customerName: createOrderDto.customerName,
        customerEmail: createOrderDto.customerEmail,
        customerPhone: createOrderDto.customerPhone,
        deliveryType: createOrderDto.deliveryType,
        deliveryAddress: createOrderDto.deliveryAddress,
        deliveryDate: new Date(createOrderDto.deliveryDate),
        deliveryTime: createOrderDto.deliveryTime,
        deliveryNotes: createOrderDto.deliveryNotes,
        deliveryZone: createOrderDto.deliveryZone,
        deliveryPrice,
        totalAmount,
        finalAmount: totalAmount + deliveryPrice,
        status: OrderStatus.PENDING,
        statusHistory: [createStatusEvent(OrderStatus.PENDING)],
        paymentStatus: PaymentStatus.PENDING,
        orderSource: OrderSource.APP,
        createdBy: null,
      });

      const savedOrder = await manager.save(order);

      for (const line of lines) line.orderId = savedOrder.id;
      await manager.insert(OrderItem, lines);
      this.eventEmitter.emit(
        ORDER_CREATED_EVENT,
        new OrderCreatedEvent({
          orderId: order.id,
          orderNumber: order.orderNumber,
          customerName: order.customerName,
          totalAmount: order.totalAmount,
          itemCount: createOrderDto.items?.length ?? 0,
          deliveryZone: order.deliveryZone ?? DeliveryType.MAGASIN,
        }),
      );

      const finalOrder = await manager.findOne(Order, {
        where: { id: savedOrder.id },
        relations: ['items'],
      });

      if (!finalOrder) {
        throw new NotFoundException(
          `Commande avec ID ${savedOrder.id} introuvable`,
        );
      }

      const clientUrl = primaryOrigin(
        this.configService.get<string>('FRONTEND_CLIENT_URL'),
      );
      const secureUrl = `${clientUrl}/order-confirmation/${finalOrder.orderNumber}?token=${finalOrder.verificationToken}`;
      this.emailService.sendOrderConfirmation({
        customerEmail: finalOrder.customerEmail,
        customerName: finalOrder.customerName,
        orderNumber: finalOrder.orderNumber,
        items: finalOrder.items.map(i => ({
          bouquetName: i.bouquetName,
          quantity: i.quantity,
          unitPrice: Number(i.unitPrice),
          subtotal: Number(i.subtotal),
        })),
        totalAmount: Number(finalOrder.totalAmount),
        deliveryPrice: Number(finalOrder.deliveryPrice),
        finalAmount: Number(finalOrder.finalAmount),
        deliveryType: finalOrder.deliveryType,
        deliveryAddress: finalOrder.deliveryAddress,
        deliveryDate: finalOrder.deliveryDate,
        deliveryTime: finalOrder.deliveryTime,
        secureUrl,
      }).catch((err: unknown) => this.logger.error('Order confirmation email failed:', err));

      this.logger.log(
        `Commande créée: ${finalOrder.orderNumber} - ${finalOrder.totalAmount} TND`,
      );

      return finalOrder;
    });
  }

  async applyDiscount(id: string, dto: ApplyDiscountDto): Promise<Order> {
    return this.dataSource.transaction(async (manager) => {
      const order = await manager.findOne(Order, {
        where: { id }, loadEagerRelations: false, lock: { mode: 'pessimistic_write' },
      });
      if (!order) throw new NotFoundException(`Commande ${id} introuvable`);
      if (
        order.status === OrderStatus.DRAFT ||
        order.status === OrderStatus.CANCELLED ||
        order.status === OrderStatus.DELIVERED ||
        order.paymentStatus === PaymentStatus.PAID
      ) {
        throw new BadRequestException('La remise est indisponible pour cette commande');
      }

      // Le total final courant intègre déjà les éventuelles remises sur paiements.
      const baseCents = Math.round((Number(order.finalAmount) + Number(order.discountAmount)) * 100);
      const paidCents = Math.round(Number(order.paidAmount) * 100);
      const discountCents = Math.round(dto.discountAmount * 100);
      if (discountCents > Math.max(0, baseCents - paidCents)) {
        throw new BadRequestException('La remise dépasse le reste à payer');
      }

      const finalCents = baseCents - discountCents;
      const paymentStatus = finalCents === paidCents ? PaymentStatus.PAID : order.paymentStatus;
      await manager.update(Order, id, {
        discountAmount: discountCents / 100,
        discountNotes: dto.discountNotes ?? '',
        finalAmount: finalCents / 100,
        paymentStatus,
      });

      return manager.findOneOrFail(Order, { where: { id }, relations: ['items'] });
    });
  }

  async createDraft(dto: CreateDraftOrderDto, adminId: string): Promise<Order> {
    return this.dataSource.transaction(async (manager) => {
      // ─── 1. Prix de livraison ────────────────────────────────────────────────
      let deliveryPrice = 0;
      if (dto.deliveryType === DeliveryType.LIVRAISON) {
        if (!dto.deliveryZone) {
          throw new BadRequestException('La zone de livraison est requise');
        }
        deliveryPrice = await this.deliveryZonesService.calculateDeliveryPrice(
          dto.deliveryZone,
        );
      }

      // ─── 2. Créer la commande DRAFT ──────────────────────────────────────────
      // Pas de vérification stock — les items ne sont pas encore choisis
      // Pas de déduction stock — elle se fera à la transition DRAFT -> CONFIRMED

      const totalAmount =
        dto.items?.reduce(
          (sum, item) => sum + item.quantity * item.unitPrice,
          0,
        ) ?? 0;

      // Pas d'acompte ici — géré séparément via POST /payments/deposit
      const order = new Order();
      order.customerName = dto.customerName;
      order.customerEmail = dto.customerEmail ?? '';
      order.customerPhone = dto.customerPhone;
      order.deliveryType = dto.deliveryType;
      order.deliveryAddress = dto.deliveryAddress ?? '';
      order.deliveryDate = new Date(dto.deliveryDate);
      order.deliveryTime = dto.deliveryTime || undefined;
      order.deliveryNotes = dto.deliveryNotes ?? '';
      order.deliveryZone = dto.deliveryZone ?? '';
      order.deliveryPrice = deliveryPrice;
      order.totalAmount = totalAmount + deliveryPrice;
      order.finalAmount = totalAmount + deliveryPrice;
      order.discountAmount = 0;
      order.depositAmount = 0;
      order.paidAmount = 0;
      order.status = OrderStatus.DRAFT;
      order.statusHistory = [createStatusEvent(order.status)];
      order.paymentStatus = PaymentStatus.PENDING;
      order.orderSource = dto.orderSource;
      order.notes = dto.notes?.trim() || undefined;
      order.createdBy = adminId;
      const savedOrder = await manager.save(order);

      // ─── 3. Récupérer la commande complète ───────────────────────────────────
      const finalOrder = await manager.findOne(Order, {
        where: { id: savedOrder.id },
      });

      if (!finalOrder) {
        throw new NotFoundException(
          `Commande DRAFT avec ID ${savedOrder.id} introuvable`,
        );
      }

      this.logger.log(
        `Commande DRAFT créée: ${finalOrder.orderNumber} - ${finalOrder.customerName} - source: ${finalOrder.orderSource} - admin: ${adminId}`,
      );

      return finalOrder;
    });
  }

  async updateStatus(
    id: string,
    updateStatusDto: UpdateStatusDto,
  ): Promise<Order> {
    const newStatus = updateStatusDto.status;
    const order = await this.dataSource.transaction(async manager => {
      const current = await manager.findOne(Order, {
        where: { id },
        select: {
          id: true,
          orderNumber: true,
          customerName: true,
          totalAmount: true,
          status: true,
          statusHistory: true,
        },
        loadEagerRelations: false,
        lock: { mode: 'pessimistic_write' },
      });
      if (!current) throw new NotFoundException(`Commande ${id} introuvable`);
      if (!this.ALLOWED_TRANSITIONS[current.status].includes(newStatus)) {
        throw new BadRequestException(`Transition de ${current.status} vers ${newStatus} non autorisée`);
      }
      let notes = updateStatusDto.notes;
      if (newStatus === OrderStatus.CONFIRMED) {
        // Une réservation sans article ne réserve aucun stock et vaut zéro
        if ((await manager.count(OrderItem, { where: { orderId: id } })) === 0) {
          throw new BadRequestException('Ajoutez au moins un article avant de confirmer la commande');
        }
        await this.deductStockForOrder(current, manager);
      }
      if (newStatus === OrderStatus.CANCELLED) {
        // Avant préparation les tiges sont intactes ; ensuite, seul l'admin le sait
        const started =
          current.status === OrderStatus.PREPARING || current.status === OrderStatus.READY;
        if (started && !updateStatusDto.stockDisposition) {
          throw new BadRequestException(
            'La préparation a commencé : indiquez si le stock est remis ou perdu',
          );
        }
        if (started && updateStatusDto.stockDisposition === 'LOSS') {
          notes = [notes, 'Stock non remis (perte)'].filter(Boolean).join(' — ');
        } else {
          await this.returnStockForOrder(current, manager);
        }
      }
      await manager.update(Order, id, {
        status: newStatus,
        statusHistory: [
          ...(current.statusHistory ?? []),
          createStatusEvent(newStatus, notes),
        ],
      });
      return current;
    });
    if (newStatus === OrderStatus.CONFIRMED) {
      this.eventEmitter.emit(
        DRAFT_ORDER_CONFIRMED_EVENT,
        new DraftOrderConfirmedEvent({
          orderId: order.id,
          orderNumber: order.orderNumber,
          customerName: order.customerName,
          totalAmount: order.totalAmount,
        }),
      );
    }

    if (newStatus === OrderStatus.CANCELLED) {
      this.eventEmitter.emit(
        ORDER_CANCELLED_EVENT,
        new OrderCancelledEvent({
          orderId: order.id,
          orderNumber: order.orderNumber,
          customerName: order.customerName,
          totalAmount: order.totalAmount,
        }),
      );
    }

    return this.findOne(id);
  }

  async getStats(): Promise<any> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [
      ordersToday,
      revenueToday,
      pendingCount,
      preparingCount,
      readyCount,
    ] = await Promise.all([
      this.ordersRepository.count({
        where: {
          createdAt: Between(today, tomorrow),
        },
      }),
      this.ordersRepository
        .createQueryBuilder('order')
        .select('SUM(order.total_amount)', 'total')
        .where('order.created_at >= :today', { today })
        .getRawOne(),
      this.ordersRepository.count({ where: { status: OrderStatus.PENDING } }),
      this.ordersRepository.count({ where: { status: OrderStatus.PREPARING } }),
      this.ordersRepository.count({ where: { status: OrderStatus.READY } }),
    ]);

    const stats = {
      today: {
        count: ordersToday,
        revenue: Number.parseFloat(revenueToday?.total || '0'),
      },
      pending: pendingCount,
      preparing: preparingCount,
      ready: readyCount,
    };

    return stats;
  }

  // ─── Sauvegarde d'une composition comme bouquet dans une transaction ────────

  private async saveBouquetFromItem(
    manager: EntityManager,
    dto: SaveBouquetDto,
    composition: CustomCompositionItemDto[],
  ): Promise<Bouquet> {
    const category = await manager.findOne(Category, {
      where: { id: dto.categoryId },
    });

    if (!category) {
      throw new NotFoundException(`Catégorie ${dto.categoryId} introuvable`);
    }

    const compositionTotal = composition.reduce(
      (sum, c) => sum + c.unitPrice * c.quantity,
      0,
    );

    const bouquet = manager.create(Bouquet, {
      name: dto.name,
      slug: await uniqueBouquetSlug(manager, dto.name),
      description: dto.description ?? '',
      categoryId: dto.categoryId,
      price: dto.price ?? compositionTotal,
      status: BouquetStatus.AVAILABLE,
      isFeatured: false,
    });

    const savedBouquet = await manager.save(bouquet);

    if (composition.length > 0) {
      await manager.insert(
        BouquetComposition,
        composition.map((comp) =>
          manager.create(BouquetComposition, {
            bouquetId: savedBouquet.id,
            productId: comp.productId,
            quantity: comp.quantity,
          }),
        ),
      );
    }

    this.logger.log(
      `Bouquet "${savedBouquet.name}" (${savedBouquet.id}) créé depuis composition commande`,
    );

    return savedBouquet;
  }

  // ─── Déduction stock — extraite en méthode privée ─────────────────────────
  // Réutilisable proprement, séparée de la logique de transition

  private async deductStockForOrder(
    order: Order,
    manager: EntityManager,
  ): Promise<void> {
    let affectedBouquetIds: string[] = [];

    // ── 1. Charger la commande avec ses items ──────────────────────────────
    const fullOrder = await manager.findOne(Order, {
      where: { id: order.id },
      relations: ['items'],
    });

    if (!fullOrder?.items?.length) return;

    // ── 2. Batch load : tous les bouquets + compositions en 1 requête ──────
    const bouquetIds = fullOrder.items
      .filter((i) => i.productType === ProductType.BOUQUET && i.bouquetId)
      .map((i) => i.bouquetId!);

    const bouquetMap = new Map<string, Bouquet>();
    if (bouquetIds.length) {
      const bouquets = await manager.find(Bouquet, {
        where: { id: In(bouquetIds) },
        relations: ['compositions'],
      });
      for (const b of bouquets) bouquetMap.set(b.id, b);
    }

    // ── 3. Calculer les déductions cumulées par produit (en mémoire) ───────
    const deductions = new Map<string, number>();

    for (const item of fullOrder.items) {
      if (item.productType === ProductType.BOUQUET && item.bouquetId) {
        const bouquet = bouquetMap.get(item.bouquetId);
        if (!bouquet) throw new BadRequestException('Bouquet manquant lors de la confirmation');
        for (const comp of bouquet.compositions) {
          deductions.set(
            comp.productId,
            (deductions.get(comp.productId) ?? 0) +
              comp.quantity * item.quantity,
          );
        }
      } else if (
        item.productType === ProductType.CUSTOM &&
        item.customComposition?.length
      ) {
        for (const comp of item.customComposition) {
          deductions.set(
            comp.productId,
            (deductions.get(comp.productId) ?? 0) + comp.quantity * item.quantity,
          );
        }
      }
    }

    if (!deductions.size) return;

    // ── 4. Batch load : tous les produits concernés en 1 requête ──────────
    const productIds = [...deductions.keys()];
    const products = await manager.find(Product, {
      where: { id: In(productIds) },
      order: { id: 'ASC' },
      lock: { mode: 'pessimistic_write' },
    });
    if (products.length !== productIds.length || products.some(p => p.stockQuantity < deductions.get(p.id)!)) {
      throw new BadRequestException('Stock insuffisant pour confirmer la commande');
    }
    const productMap = new Map<string, Product>(
      products.map((p) => [p.id, p]),
    );

    // ── 5. Bulk UPDATE via unnest — 0 interpolation dans le SQL ──────────
    const productIdArray = [...deductions.keys()];
    const quantityArray = [...deductions.values()];

    await manager.query(
      `UPDATE products
       SET stock_quantity = stock_quantity - d.qty
       FROM unnest($1::uuid[], $2::numeric[]) AS d(id, qty)
       WHERE products.id = d.id`,
      [productIdArray, quantityArray],
    );

    // ── 6. Bulk INSERT des mouvements de stock en 1 requête ────────────────
    const movements = [...deductions.entries()].map(([productId, qty]) => {
      const product = productMap.get(productId);
      return manager.create(StockMovement, {
        productId,
        movementType: 'OUT' as MovementType,
        quantity: qty,
        previousQuantity: product?.stockQuantity ?? 0,
        newQuantity: Math.max(0, (product?.stockQuantity ?? 0) - qty),
        reason: `Commande ${order.orderNumber} confirmée`,
        referenceType: ORDER_STOCK_REFERENCE,
        referenceId: order.id,
      });
    });

    await manager.insert(StockMovement, movements);

    // ── 7. Émettre LOW_STOCK en mémoire — 0 requête supplémentaire ─────────
    const lowStockProductIds: string[] = [];
    for (const product of products) {
      const deducted = deductions.get(product.id) ?? 0;
      const newQty = Math.max(0, product.stockQuantity - deducted);
      if (newQty <= product.stockAlertThreshold) {
        this.eventEmitter.emit(
          LOW_STOCK_EVENT,
          new LowStockEvent({
            productId: product.id,
            productName: product.name,
            currentStock: newQty,
            threshold: product.stockAlertThreshold,
          }),
        );
      }
      if (newQty < product.stockAlertThreshold) {
        lowStockProductIds.push(product.id);
      }
    }

    // ── 8. Masquer les bouquets contenant un produit strictement sous seuil ─
    if (lowStockProductIds.length > 0) {
      const rows = await manager.query<{ bouquet_id: string }[]>(
        `SELECT DISTINCT bouquet_id
         FROM bouquet_compositions
         WHERE product_id = ANY($1::uuid[])`,
        [lowStockProductIds],
      );
      affectedBouquetIds = rows.map((r) => r.bouquet_id);
      if (affectedBouquetIds.length > 0) {
        await manager.query(
          `UPDATE bouquets
           SET is_featured = false, status = 'out_of_stock'
           WHERE id = ANY($1::uuid[]) AND status <> 'retired'`,
          [affectedBouquetIds],
        );
      }
    }

    if (affectedBouquetIds.length > 0) {
      this.logger.log(
        `${affectedBouquetIds.length} bouquet(s) masqués (out_of_stock) suite au stock bas — commande ${order.orderNumber}`,
      );
    }

    this.logger.log(
      `Stock déduit pour commande ${order.orderNumber} (transition -> CONFIRMED)`,
    );
  }

  /**
   * Rend au stock ce que la commande en a réellement sorti, d'après ses
   * mouvements : la composition d'un bouquet a pu changer depuis.
   */
  private async returnStockForOrder(
    order: Order,
    manager: EntityManager,
  ): Promise<void> {
    const rows = await manager.query<{ product_id: string; quantity: string }[]>(
      `SELECT product_id,
              SUM(CASE WHEN movement_type = 'OUT' THEN quantity ELSE -quantity END) AS quantity
       FROM stock_movements
       WHERE reference_type = $1 AND reference_id = $2
       GROUP BY product_id
       HAVING SUM(CASE WHEN movement_type = 'OUT' THEN quantity ELSE -quantity END) > 0`,
      [ORDER_STOCK_REFERENCE, order.id],
    );
    if (!rows?.length) return;

    const quantities = new Map(rows.map((row) => [row.product_id, Number(row.quantity)]));
    const products = await manager.find(Product, {
      where: { id: In([...quantities.keys()]) },
      order: { id: 'ASC' },
      lock: { mode: 'pessimistic_write' },
    });

    for (const product of products) {
      const quantity = quantities.get(product.id)!;
      const newQuantity = product.stockQuantity + quantity;
      await manager.update(Product, product.id, { stockQuantity: newQuantity });
      await manager.insert(StockMovement, {
        productId: product.id,
        movementType: 'IN',
        quantity,
        previousQuantity: product.stockQuantity,
        newQuantity,
        reason: `Commande ${order.orderNumber} annulée`,
        referenceType: ORDER_STOCK_REFERENCE,
        referenceId: order.id,
      });
    }

    await restoreRestockedBouquets(manager, products.map((product) => product.id));
  }

  async createWalkIn(
    dto: CreateWalkInOrderDto,
    adminId: string,
  ): Promise<Order> {
    if (!dto.items?.length) {
      throw new BadRequestException('Ajoutez au moins un article');
    }
    const items = dto.items;
    return this.dataSource.transaction(async (manager) => {
      // ─── 1. Prix de livraison ──────────────────────────────────────────────
      let deliveryPrice = 0;
      if (dto.deliveryType === DeliveryType.LIVRAISON) {
        if (!dto.deliveryZone) {
          throw new BadRequestException('La zone de livraison est requise');
        }
        deliveryPrice = await this.deliveryZonesService.calculateDeliveryPrice(
          dto.deliveryZone,
        );
      }

      // ─── 2. Créer la commande directement CONFIRMED ────────────────────────
      const itemsCents = items.reduce(
        (sum, item) => sum + Math.round(item.quantity * item.unitPrice * 100),
        0,
      );
      const grossCents = itemsCents + Math.round(deliveryPrice * 100);
      const discountCents = Math.round((dto.discountAmount ?? 0) * 100);
      if (discountCents > grossCents) {
        throw new BadRequestException('La remise dépasse le montant de la commande');
      }
      const finalCents = grossCents - discountCents;
      const receivedCents = Math.round(dto.paymentAmount * 100);
      if (receivedCents > finalCents) {
        throw new BadRequestException('Le montant encaissé dépasse le total de la commande');
      }
      const paymentStatus = receivedCents === finalCents
        ? PaymentStatus.PAID
        : receivedCents > 0 ? PaymentStatus.PARTIAL : PaymentStatus.PENDING;
      if (finalCents > 0 && dto.paymentStatus !== paymentStatus) {
        throw new BadRequestException('Le montant encaissé ne correspond pas au statut du paiement');
      }

      const totalAmount = grossCents / 100;

      const order = manager.create(Order, {
        customerName: dto.customerName,
        customerEmail: dto.customerEmail ?? '',
        customerPhone: dto.customerPhone,
        deliveryType: dto.deliveryType,
        deliveryAddress: dto.deliveryAddress ?? '',
        deliveryDate: new Date(dto.deliveryDate),
        deliveryTime: dto.deliveryTime || undefined,
        deliveryNotes: dto.deliveryNotes ?? '',
        deliveryZone: dto.deliveryZone ?? '',
        deliveryPrice,
        totalAmount,
        finalAmount: finalCents / 100,
        discountAmount: discountCents / 100,
        depositAmount: 0,
        paidAmount: receivedCents / 100,
        notes: dto.notes ?? '',
        status: OrderStatus.CONFIRMED,
        statusHistory: [createStatusEvent(OrderStatus.CONFIRMED)],
        paymentStatus,
        orderSource: dto.orderSource,
        createdBy: adminId,
      });

      const savedOrder = await manager.save(order);

      // ─── 3. Items — batch INSERT (1 requête) ──────────────────────────────
      const walkInItems: OrderItem[] = [];
      for (const itemDto of items) {
        let productType = itemDto.productType ?? ProductType.BOUQUET;
        let bouquetId = itemDto.bouquetId;
        let bouquetName = itemDto.bouquetName;
        let customComposition = itemDto.customComposition;

        if (
          itemDto.saveBouquet &&
          itemDto.productType === ProductType.CUSTOM &&
          itemDto.customComposition?.length
        ) {
          const newBouquet = await this.saveBouquetFromItem(
            manager,
            itemDto.saveBouquet,
            itemDto.customComposition,
          );
          productType = ProductType.BOUQUET;
          bouquetId = newBouquet.id;
          bouquetName = newBouquet.name;
          customComposition = undefined;
        }

        walkInItems.push(
          manager.create(OrderItem, {
            orderId: savedOrder.id,
            productType,
            bouquetId,
            bouquetName,
            bouquetImage: itemDto.bouquetImage,
            customComposition,
            quantity: itemDto.quantity,
            unitPrice: itemDto.unitPrice,
            subtotal: itemDto.quantity * itemDto.unitPrice,
          }),
        );
      }
      if (walkInItems.length > 0) {
        await manager.insert(OrderItem, walkInItems);
      }

      // ─── 4. Déduction stock ────────────────────────────────────────────────
      await this.deductStockForOrder(savedOrder, manager);

      // ─── 5. Paiement ───────────────────────────────────────────────────────
      if (receivedCents > 0) {
        // Le type est déterminé côté serveur selon le statut : PAID → PAYMENT, sinon DEPOSIT
        const paymentType =
          paymentStatus === PaymentStatus.PAID
            ? PaymentType.PAYMENT
            : PaymentType.DEPOSIT;

        await manager.save(
          manager.create(OrderPayment, {
            orderId: savedOrder.id,
            amount: receivedCents / 100,
            discountAmount: 0, // La remise de commande est déjà déduite du total.
            paymentMethod: dto.paymentMethod ?? PaymentMethod.CASH,
            paymentType,
            paymentStatus,
            notes: dto.paymentNotes,
          }),
        );
      }

      // ─── 6. Event ──────────────────────────────────────────────────────────
      this.eventEmitter.emit(
        DRAFT_ORDER_CONFIRMED_EVENT,
        new DraftOrderConfirmedEvent({
          orderId: savedOrder.id,
          orderNumber: savedOrder.orderNumber,
          customerName: savedOrder.customerName,
          totalAmount,
        }),
      );

      return manager.findOneOrFail(Order, {
        where: { id: savedOrder.id },
        relations: ['items'],
      });
    });
  }

  async confirmDraftWithItems(
    draftId: string,
    dto: ConfirmDraftWithItemsDto,
  ): Promise<Order> {
    return this.dataSource.transaction(async (manager) => {
      const draft = await manager.findOne(Order, {
        where: { id: draftId },
        select: {
          id: true,
          status: true,
          statusHistory: true,
          deliveryPrice: true,
          discountAmount: true,
          paidAmount: true,
          orderNumber: true,
          customerName: true,
        },
        loadEagerRelations: false,
        lock: { mode: 'pessimistic_write' },
      });
      if (!draft) throw new NotFoundException(`Commande ${draftId} introuvable`);
      if (draft.status !== OrderStatus.DRAFT) {
        throw new BadRequestException(`La commande n'est pas en statut DRAFT`);
      }

      await manager
        .createQueryBuilder()
        .delete()
        .from(OrderItem)
        .where('order_id = :orderId', { orderId: draft.id })
        .execute();

      const draftItems: OrderItem[] = [];
      for (const itemDto of dto.items) {
        let productType = itemDto.productType ?? ProductType.BOUQUET;
        let bouquetId = itemDto.bouquetId;
        let bouquetName = itemDto.bouquetName;
        let customComposition = itemDto.customComposition;

        if (
          itemDto.saveBouquet &&
          itemDto.productType === ProductType.CUSTOM &&
          itemDto.customComposition?.length
        ) {
          const newBouquet = await this.saveBouquetFromItem(
            manager,
            itemDto.saveBouquet,
            itemDto.customComposition,
          );
          productType = ProductType.BOUQUET;
          bouquetId = newBouquet.id;
          bouquetName = newBouquet.name;
          customComposition = undefined;
        }

        draftItems.push(
          manager.create(OrderItem, {
            orderId: draftId,
            productType,
            bouquetId,
            bouquetName,
            bouquetImage: itemDto.bouquetImage,
            customComposition,
            quantity: itemDto.quantity,
            unitPrice: itemDto.unitPrice,
            subtotal: itemDto.quantity * itemDto.unitPrice,
          }),
        );
      }
      if (draftItems.length > 0) {
        await manager.insert(OrderItem, draftItems);
      }

      const itemsSubtotalCents = dto.items.reduce(
        (sum, item) => sum + Math.round(item.quantity * item.unitPrice * 100),
        0,
      );
      const discountAmount = dto.discountAmount ?? Number(draft.discountAmount);
      const totalCents = itemsSubtotalCents + Math.round(Number(draft.deliveryPrice) * 100);
      const totalAmount = totalCents / 100;
      const finalCents = Math.max(0, totalCents - Math.round(discountAmount * 100));
      const previousCents = Math.round(Number(draft.paidAmount) * 100);
      const paymentCents = Math.round(dto.paymentAmount * 100);
      if (paymentCents > Math.max(0, finalCents - previousCents)) {
        throw new BadRequestException(
          'Le montant encaissé dépasse le solde de la commande',
        );
      }
      const paidCents = previousCents + paymentCents;
      let paymentStatus = PaymentStatus.PENDING;
      if (paidCents >= finalCents) {
        paymentStatus = PaymentStatus.PAID;
      } else if (paidCents > 0) {
        paymentStatus = PaymentStatus.PARTIAL;
      }

      await manager.update(Order, draft.id, {
        status: OrderStatus.CONFIRMED,
        statusHistory: [
          ...(draft.statusHistory ?? []),
          createStatusEvent(OrderStatus.CONFIRMED),
        ],
        totalAmount,
        finalAmount: finalCents / 100,
        discountAmount,
        paidAmount: paidCents / 100,
        paymentStatus,
      });

      // update in-memory fields for downstream use (deductStockForOrder needs id + orderNumber)
      draft.status = OrderStatus.CONFIRMED;
      draft.totalAmount = totalAmount;

      await this.deductStockForOrder(draft, manager);

      if (paymentCents > 0) {
        const paymentType =
          paymentStatus === PaymentStatus.PAID
            ? PaymentType.PAYMENT
            : PaymentType.DEPOSIT;

        await manager.save(
          manager.create(OrderPayment, {
            orderId: draft.id,
            amount: paymentCents / 100,
            discountAmount: 0, // La remise de commande est déjà déduite du total.
            paymentMethod: dto.paymentMethod ?? PaymentMethod.CASH,
            paymentType,
            paymentStatus,
            notes: dto.paymentNotes,
          }),
        );
      }

      this.eventEmitter.emit(
        DRAFT_ORDER_CONFIRMED_EVENT,
        new DraftOrderConfirmedEvent({
          orderId: draft.id,
          orderNumber: draft.orderNumber,
          customerName: draft.customerName,
          totalAmount,
        }),
      );

      return manager.findOneOrFail(Order, {
        where: { id: draft.id },
        relations: ['items'],
      });
    });
  }

  async getDailyPayments(date?: string): Promise<DailyPaymentsSummaryDto> {
    const dateStr = date ?? shopDay();
    const parsed = new Date(`${dateStr}T00:00:00Z`);
    if (
      typeof dateStr !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(dateStr) ||
      Number.isNaN(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== dateStr
    ) {
      throw new BadRequestException('La date doit être au format AAAA-MM-JJ');
    }

    // Les encaissements sont rattachés au jour de la boutique, indépendamment de la livraison.

    const payments = await this.orderPaymentsRepository
      .createQueryBuilder('payment')
      .innerJoinAndSelect('payment.order', 'order')
      .where(`payment.paid_at >= ${utcStartOfShopDaySql(':shopDate')}`, { shopDate: dateStr })
      .andWhere(`payment.paid_at < ${utcStartOfShopDaySql('CAST(:shopDate AS date) + 1')}`)
      .andWhere('order.status != :cancelled', {
        cancelled: OrderStatus.CANCELLED,
      })
      .orderBy('payment.paid_at', 'DESC')
      .addOrderBy('payment.id', 'DESC')
      .getMany();

    // ─── Grouper les paiements par order_id ────────────────────────────────
    // Une commande peut avoir plusieurs paiements (acompte + solde)

    const byOrder = new Map<
      string,
      {
        order: Order;
        payments: OrderPayment[];
      }
    >();

    for (const payment of payments) {
      const existing = byOrder.get(payment.orderId);
      if (existing) {
        existing.payments.push(payment);
      } else {
        byOrder.set(payment.orderId, {
          order: payment.order,
          payments: [payment],
        });
      }
    }

    // ─── Mapper chaque groupe order → DailyPaymentItemDto ─────────────────

    const mappedOrders: DailyPaymentItemDto[] = [];

    for (const { order, payments: orderPayments } of byOrder.values()) {
      // Trier par date pour avoir le plus récent en dernier
      const sorted = [...orderPayments].sort(
        (a, b) => new Date(a.paidAt).getTime() - new Date(b.paidAt).getTime(),
      );

      // Dernier paiement → détermine le label
      const lastPayment = sorted.at(-1)!;

      let paymentLabel: string;
      if (lastPayment.paymentType === PaymentType.DEPOSIT) {
        paymentLabel = 'Acompte';
      } else if (lastPayment.paymentStatus === PaymentStatus.PARTIAL) {
        paymentLabel = 'Partiellement payé';
      } else {
        paymentLabel = 'Payé';
      }

      // Somme des montants encaissés sur cette commande
      const paidCents = orderPayments.reduce(
        (sum, payment) => sum + Math.round(Number(payment.amount) * 100)
          - Math.round(Number(payment.discountAmount ?? 0) * 100),
        0,
      );

      const finalAmount =
        Number(order.finalAmount ?? order.totalAmount);
      const remainingAmount = Math.max(0, finalAmount - Number(order.paidAmount));

      mappedOrders.push({
        id: order.id,
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        status: order.status,
        paymentStatus: lastPayment.paymentStatus,
        paymentMethod: lastPayment.paymentMethod,
        paymentType: lastPayment.paymentType,
        totalAmount: Number(order.totalAmount),
        finalAmount,
        paidAmount: paidCents / 100,
        depositAmount: Number(order.depositAmount),
        remainingAmount,
        paymentLabel,
        deliveryType: order.deliveryType,
        deliveryDate: order.deliveryDate,
        // Historique complet des paiements de la commande
        paymentHistory: orderPayments.map((p) => ({
          id: p.id,
          amount: Number(p.amount) - Number(p.discountAmount ?? 0),
          paymentMethod: p.paymentMethod,
          paymentType: p.paymentType,
          paymentStatus: p.paymentStatus,
          notes: p.notes,
          paidAt: p.paidAt,
        })),
      });
    }

    // ─── Résumé ────────────────────────────────────────────────────────────

    const fullyPaid = mappedOrders
      .filter((o) => o.paymentLabel === 'Payé')
      .reduce((sum, o) => sum + Math.round(o.paidAmount * 100), 0);

    const partiallyPaid = mappedOrders
      .filter((o) => o.paymentLabel !== 'Payé')
      .reduce((sum, o) => sum + Math.round(o.paidAmount * 100), 0);

    const result: DailyPaymentsSummaryDto = {
      date: dateStr,
      totalOrders: mappedOrders.length,
      totalCollected: (fullyPaid + partiallyPaid) / 100,
      fullyPaid: fullyPaid / 100,
      partiallyPaid: partiallyPaid / 100,
      orders: mappedOrders,
    };

    return result;
  }

}
