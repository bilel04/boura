import {
  BadRequestException,
  Injectable,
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
import { RedisService } from 'src/redis/redis.service';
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
} from './entities/order.entity';
import { PaymentStatus } from './enums/payment-status.enum';
import {
  DailyPaymentItemDto,
  DailyPaymentsSummaryDto,
} from './dto/daily-payment.dto';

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
    private readonly redisService: RedisService,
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
    const order = await this.ordersRepository.findOne({
      where: { id },
      relations: ['items'],
    });

    if (!order) {
      throw new NotFoundException(`Commande avec ID ${id} introuvable`);
    }

    return order;
  }

  async findByOrderNumberWithToken(
    orderNumber: string,
    verificationToken: string,
  ): Promise<Order | null> {
    return await this.ordersRepository.findOne({
      where: {
        orderNumber: orderNumber,
        verificationToken: verificationToken,
      },
      relations: ['items'],
    });
  }

  /**
   * Récupérer commande par numéro + email (ALTERNATIVE)
   */
  async findByOrderNumberAndEmail(
    orderNumber: string,
    email: string,
  ): Promise<Order | null> {
    return await this.ordersRepository.findOne({
      where: {
        orderNumber: orderNumber,
        customerEmail: email.toLowerCase().trim(),
      },
      relations: ['items'],
    });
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

      // Recalcul du total depuis les items
      const totalAmount =
        createOrderDto.items?.reduce(
          (sum, item) => sum + item.quantity * item.unitPrice,
          0,
        ) ?? 0;

      if (createOrderDto.items) {
        // 1. Batch load : tous les bouquets + produits custom en 2 requêtes parallèles
        const bouquetItemIds = [
          ...new Set(
            createOrderDto.items
              .filter((i) => i.productType === 'BOUQUET' && i.bouquetId)
              .map((i) => i.bouquetId!),
          ),
        ];
        const customProductIds = [
          ...new Set(
            createOrderDto.items
              .filter((i) => i.productType !== 'BOUQUET' && i.customComposition?.length)
              .flatMap((i) => i.customComposition!.map((c) => c.productId)),
          ),
        ];

        const [bouquets, customProducts] = await Promise.all([
          bouquetItemIds.length
            ? manager.find(Bouquet, {
                where: { id: In(bouquetItemIds) },
                relations: ['compositions', 'compositions.product'],
              })
            : Promise.resolve([]),
          customProductIds.length
            ? manager.find(Product, { where: { id: In(customProductIds) } })
            : Promise.resolve([]),
        ]);

        const bouquetMap = new Map<string, Bouquet>(bouquets.map((b) => [b.id, b]));
        const customProductMap = new Map<string, Product>(customProducts.map((p) => [p.id, p]));

        // 1b. Vérifier le stock en mémoire — 0 requête supplémentaire
        for (const item of createOrderDto.items) {
          if (item.productType === 'BOUQUET') {
            const bouquet = bouquetMap.get(item.bouquetId!);
            if (!bouquet) {
              throw new NotFoundException(`Bouquet ${item.bouquetId} introuvable`);
            }
            for (const comp of bouquet.compositions) {
              const requiredQty = comp.quantity * item.quantity;
              if (comp.product.stockQuantity < requiredQty) {
                throw new BadRequestException(
                  `Stock insuffisant pour ${comp.product.name}. Disponible: ${comp.product.stockQuantity}, Requis: ${requiredQty}`,
                );
              }
            }
          } else {
            if (item.customComposition && item.customComposition.length > 0) {
              for (const comp of item.customComposition) {
                const product = customProductMap.get(comp.productId);
                if (!product) {
                  throw new NotFoundException(`Produit ${comp.productId} introuvable`);
                }
                if (product.stockQuantity < comp.quantity) {
                  throw new BadRequestException(
                    `Stock insuffisant pour ${comp.productName}. Disponible: ${product.stockQuantity}, Requis: ${comp.quantity}`,
                  );
                }
              }
            }
          }
        }
      }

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
        paymentStatus: PaymentStatus.PENDING,
        orderSource: OrderSource.APP,
        createdBy: null,
      });

      const savedOrder = await manager.save(order);

      // 3. Créer les order_items — batch INSERT (1 requête)
      if (createOrderDto.items) {
        const itemsToInsert: OrderItem[] = [];
        for (const itemDto of createOrderDto.items) {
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

          itemsToInsert.push(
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
        if (itemsToInsert.length > 0) {
          await manager.insert(OrderItem, itemsToInsert);
        }
      }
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

      const clientUrl = this.configService.get<string>('FRONTEND_CLIENT_URL') ?? '';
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
        `Commande créée: ${finalOrder.orderNumber} - ${finalOrder.customerEmail} - ${finalOrder.totalAmount}€`,
      );

      await this.redisService.del('orders:stats');

      return finalOrder;
    });
  }

  async applyDiscount(id: string, dto: ApplyDiscountDto): Promise<Order> {
    const order = await this.findOne(id);

    if (
      order.status === OrderStatus.CANCELLED ||
      order.status === OrderStatus.DELIVERED ||
      order.paymentStatus === PaymentStatus.PAID
    ) {
      let reason: string;
      if (order.status === OrderStatus.CANCELLED) reason = 'annulée';
      else if (order.status === OrderStatus.DELIVERED) reason = 'livrée';
      else reason = 'déjà payée';
      throw new BadRequestException(
        `Impossible d'appliquer une remise sur une commande ${reason}`,
      );
    }

    const maxDiscount = order.totalAmount + order.deliveryPrice;
    if (dto.discountAmount > maxDiscount) {
      throw new BadRequestException(
        `La remise (${dto.discountAmount} TND) ne peut pas dépasser le montant total (${maxDiscount} TND)`,
      );
    }

    const newFinalAmount = Math.max(
      0,
      order.totalAmount + order.deliveryPrice - dto.discountAmount,
    );

    await this.ordersRepository.update(id, {
      discountAmount: dto.discountAmount,
      discountNotes: dto.discountNotes,
      finalAmount: newFinalAmount,
    });

    this.logger.log(
      `Remise appliquée — commande ${order.orderNumber} — remise: ${dto.discountAmount} TND — final: ${newFinalAmount} TND`,
    );

    return this.findOne(id);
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
      order.deliveryTime = dto.deliveryTime ?? '';
      order.deliveryNotes = dto.deliveryNotes ?? '';
      order.deliveryZone = dto.deliveryZone;
      order.deliveryPrice = deliveryPrice;
      order.totalAmount = totalAmount + deliveryPrice;
      order.finalAmount = totalAmount + deliveryPrice;
      order.discountAmount = 0;
      order.depositAmount = 0;
      order.paidAmount = 0;
      order.status = OrderStatus.DRAFT;
      order.paymentStatus = PaymentStatus.PENDING;
      order.orderSource = dto.orderSource;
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

      await this.redisService.del('orders:stats');

      return finalOrder;
    });
  }

  async updateStatus(
    id: string,
    updateStatusDto: UpdateStatusDto,
  ): Promise<Order> {
    const order = await this.findOne(id);
    const newStatus = updateStatusDto.status;

    // Vérifier transition autorisée
    if (!this.ALLOWED_TRANSITIONS[order.status].includes(newStatus)) {
      throw new BadRequestException(
        `Transition de ${order.status} vers ${newStatus} non autorisée`,
      );
    }

    await this.ordersRepository.update(id, { status: newStatus });
    this.logger.log(
      `Statut commande ${order.orderNumber} mis à jour: ${order.status} → ${newStatus}`,
    );

    // ─── CONFIRMED — déduction stock + event ────────────────────────────────
    // Déclenché depuis DRAFT ou PENDING
    // C'est le seul endroit où le stock est déduit pour les commandes admin

    if (
      newStatus === OrderStatus.CONFIRMED &&
      (order.status === OrderStatus.DRAFT ||
        order.status === OrderStatus.PENDING)
    ) {
      await this.deductStockForOrder(order);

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
    await this.redisService.del('orders:stats');

    return this.findOne(id);
  }

  async getStats(): Promise<any> {
    const cacheKey = 'orders:stats';
    const cached = await this.redisService.get(cacheKey);
    if (cached) return cached;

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

    await this.redisService.set(cacheKey, stats, 60); // 1 min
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
    existingManager?: EntityManager,
  ): Promise<void> {
    let affectedBouquetIds: string[] = [];

    const execute = async (manager: EntityManager): Promise<void> => {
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
          if (!bouquet) continue;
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
              (deductions.get(comp.productId) ?? 0) + comp.quantity,
            );
          }
        }
      }

      if (!deductions.size) return;

      // ── 4. Batch load : tous les produits concernés en 1 requête ──────────
      const productIds = [...deductions.keys()];
      const products = await manager.find(Product, {
        where: { id: In(productIds) },
      });
      const productMap = new Map<string, Product>(
        products.map((p) => [p.id, p]),
      );

      // ── 5. Bulk UPDATE via unnest — 0 interpolation dans le SQL ──────────
      const productIdArray = [...deductions.keys()];
      const quantityArray = [...deductions.values()];

      await manager.query(
        `UPDATE products
         SET stock_quantity = GREATEST(0, stock_quantity - d.qty)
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
             WHERE id = ANY($1::uuid[])`,
            [affectedBouquetIds],
          );
        }
      }
    };

    if (existingManager) {
      await execute(existingManager);
    } else {
      await this.dataSource.transaction(execute);
    }

    if (affectedBouquetIds.length > 0) {
      await this.redisService.del('bouquets:featured');
      this.logger.log(
        `${affectedBouquetIds.length} bouquet(s) masqués (out_of_stock) suite au stock bas — commande ${order.orderNumber}`,
      );
    }

    this.logger.log(
      `Stock déduit pour commande ${order.orderNumber} (transition -> CONFIRMED)`,
    );
  }

  async createWalkIn(
    dto: CreateWalkInOrderDto,
    adminId: string,
  ): Promise<Order> {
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
      const discountAmount = dto.discountAmount ?? 0;
      const itemsSubtotal =
        dto.items?.reduce(
          (sum, item) => sum + item.quantity * item.unitPrice,
          0,
        ) ?? 0;
      // totalAmount = articles + livraison (montant brut avant remise) — cohérent avec createDraft
      const totalAmount = itemsSubtotal + deliveryPrice;
      const finalAmount = Math.max(0, totalAmount - discountAmount);

      const order = manager.create(Order, {
        customerName: dto.customerName,
        customerEmail: dto.customerEmail ?? '',
        customerPhone: dto.customerPhone,
        deliveryType: dto.deliveryType,
        deliveryAddress: dto.deliveryAddress ?? '',
        deliveryDate: new Date(dto.deliveryDate),
        deliveryTime: dto.deliveryTime ?? '',
        deliveryNotes: dto.deliveryNotes ?? '',
        deliveryZone: dto.deliveryZone,
        deliveryPrice,
        totalAmount,
        finalAmount,
        discountAmount,
        depositAmount: 0,
        paidAmount: dto.paymentAmount,
        notes: dto.notes ?? '',
        status: OrderStatus.CONFIRMED,
        paymentStatus: dto.paymentStatus,
        orderSource: dto.orderSource,
        createdBy: adminId,
      });

      const savedOrder = await manager.save(order);

      // ─── 3. Items — batch INSERT (1 requête) ──────────────────────────────
      const walkInItems: OrderItem[] = [];
      for (const itemDto of dto.items ?? []) {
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
      if (dto.paymentStatus !== PaymentStatus.PENDING) {
        // Le type est déterminé côté serveur selon le statut : PAID → PAYMENT, sinon DEPOSIT
        const paymentType =
          dto.paymentStatus === PaymentStatus.PAID
            ? PaymentType.PAYMENT
            : PaymentType.DEPOSIT;

        await manager.save(
          manager.create(OrderPayment, {
            orderId: savedOrder.id,
            amount: dto.paymentAmount,
            discountAmount,
            paymentMethod: PaymentMethod.CASH,
            paymentType,
            paymentStatus: dto.paymentStatus,
            notes: dto.paymentNotes,
          }),
        );
      }

      // ─── 6. Event + cache ──────────────────────────────────────────────────
      this.eventEmitter.emit(
        DRAFT_ORDER_CONFIRMED_EVENT,
        new DraftOrderConfirmedEvent({
          orderId: savedOrder.id,
          orderNumber: savedOrder.orderNumber,
          customerName: savedOrder.customerName,
          totalAmount,
        }),
      );

      await this.redisService.del('orders:stats');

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

      const itemsSubtotal = dto.items.reduce(
        (sum, item) => sum + item.quantity * item.unitPrice,
        0,
      );
      const discountAmount = dto.discountAmount ?? Number(draft.discountAmount);
      const totalAmount = itemsSubtotal + Number(draft.deliveryPrice);
      const finalAmount = Math.max(0, totalAmount - discountAmount);

      await manager.update(Order, draft.id, {
        status: OrderStatus.CONFIRMED,
        totalAmount,
        finalAmount,
        discountAmount,
        paidAmount: dto.paymentAmount,
        paymentStatus: dto.paymentStatus,
      });

      // update in-memory fields for downstream use (deductStockForOrder needs id + orderNumber)
      draft.status = OrderStatus.CONFIRMED;
      draft.totalAmount = totalAmount;

      await this.deductStockForOrder(draft, manager);

      if (dto.paymentStatus !== PaymentStatus.PENDING) {
        const paymentType =
          dto.paymentStatus === PaymentStatus.PAID
            ? PaymentType.PAYMENT
            : PaymentType.DEPOSIT;

        await manager.save(
          manager.create(OrderPayment, {
            orderId: draft.id,
            amount: dto.paymentAmount,
            discountAmount,
            paymentMethod: PaymentMethod.CASH,
            paymentType,
            paymentStatus: dto.paymentStatus,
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

      await this.redisService.del('orders:stats');

      return manager.findOneOrFail(Order, {
        where: { id: draft.id },
        relations: ['items'],
      });
    });
  }

  async getDailyPayments(date?: string): Promise<DailyPaymentsSummaryDto> {
    const targetDate = date ? new Date(date) : new Date();
    const dateStr = targetDate.toISOString().slice(0, 10); // YYYY-MM-DD

    const cacheKey = `orders:daily-payments:${dateStr}`;
    const cached =
      await this.redisService.get<DailyPaymentsSummaryDto>(cacheKey);
    if (cached) return cached;

    // ─── Récupérer tous les paiements du jour J ────────────────────────────
    // Jointure avec order pour exclure les CANCELLED
    // et filtrer par delivery_date de la commande liée

    const payments = await this.orderPaymentsRepository
      .createQueryBuilder('payment')
      .innerJoinAndSelect('payment.order', 'order')
      .where('DATE(payment.paid_at) = :date', { date: dateStr })
      .andWhere('order.status != :cancelled', {
        cancelled: OrderStatus.CANCELLED,
      })
      .orderBy('payment.paid_at', 'DESC')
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
      const paidAmount = orderPayments.reduce(
        (sum, p) => sum + Number(p.amount),
        0,
      );

      const finalAmount =
        Number(order.finalAmount) || Number(order.totalAmount);
      const remainingAmount = Math.max(0, finalAmount - paidAmount);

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
        paidAmount,
        depositAmount: Number(order.depositAmount),
        remainingAmount,
        paymentLabel,
        deliveryType: order.deliveryType,
        deliveryDate: order.deliveryDate,
        // Historique complet des paiements de la commande
        paymentHistory: orderPayments.map((p) => ({
          id: p.id,
          amount: Number(p.amount),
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
      .reduce((sum, o) => sum + o.paidAmount, 0);

    const partiallyPaid = mappedOrders
      .filter((o) => o.paymentLabel !== 'Payé')
      .reduce((sum, o) => sum + o.paidAmount, 0);

    const result: DailyPaymentsSummaryDto = {
      date: dateStr,
      totalOrders: mappedOrders.length,
      totalCollected: fullyPaid + partiallyPaid,
      fullyPaid,
      partiallyPaid,
      orders: mappedOrders,
    };

    await this.redisService.set(cacheKey, result, 120);
    return result;
  }

}
