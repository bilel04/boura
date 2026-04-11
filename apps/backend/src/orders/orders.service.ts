import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { DeliveryZonesService } from 'src/delivery-zones/delivery-zones.service';
import {
  LOW_STOCK_EVENT,
  LowStockEvent,
} from 'src/notifications/events/low-stock.event';
import {
  ORDER_CREATED_EVENT,
  OrderCreatedEvent,
} from 'src/notifications/events/order-created.event';
import { RedisService } from 'src/redis/redis.service';
import { Between, DataSource, Repository } from 'typeorm';
import { Bouquet } from '../bouquets/entities/bouquet.entity';
import { Product } from '../products/entities/product.entity';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { OrderItem, ProductType } from './entities/order-item.entity';
import {
  DeliveryType,
  Order,
  OrderStatus,
  PaymentStatus,
} from './entities/order.entity';
import {
  ORDER_CANCELLED_EVENT,
  OrderCancelledEvent,
} from 'src/notifications/events/order-cancelled.event';
import { PaginatedResponseDto } from './dto/paginated-orders.dto';
import { FindAllOrdersDto } from './dto/find-all-orders.dto';

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  // Transitions autorisées par statut
  private readonly ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
    [OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
    [OrderStatus.CONFIRMED]: [OrderStatus.PREPARING, OrderStatus.CANCELLED],
    [OrderStatus.PREPARING]: [OrderStatus.READY, OrderStatus.CANCELLED],
    [OrderStatus.READY]: [OrderStatus.DELIVERED, OrderStatus.CANCELLED],
    [OrderStatus.DELIVERED]: [],
    [OrderStatus.CANCELLED]: [],
  };

  constructor(
    @InjectRepository(Order)
    private ordersRepository: Repository<Order>,
    private readonly deliveryZonesService: DeliveryZonesService,
    private dataSource: DataSource,
    private redisService: RedisService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async findAll(): Promise<Order[]> {
    return this.ordersRepository.find({
      relations: ['items'],
      order: { createdAt: 'DESC' },
    });
  }

  async findAllPaginated(
    dto: FindAllOrdersDto,
  ): Promise<PaginatedResponseDto<Order>> {
    const { status, search, page = 1, limit = 10 } = dto;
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
      // 1. Vérifier stock pour tous les items
      for (const item of createOrderDto.items) {
        if (item.productType === 'BOUQUET') {
          const bouquet = await manager.findOne(Bouquet, {
            where: { id: item.bouquetId },
            relations: ['compositions', 'compositions.product'],
          });

          if (!bouquet) {
            throw new NotFoundException(
              `Bouquet ${item.bouquetId} introuvable`,
            );
          }

          // Vérifier stock de chaque produit du bouquet
          for (const comp of bouquet.compositions) {
            const requiredQty = comp.quantity * item.quantity;
            if (comp.product.stockQuantity < requiredQty) {
              throw new BadRequestException(
                `Stock insuffisant pour ${comp.product.name}. Disponible: ${comp.product.stockQuantity}, Requis: ${requiredQty}`,
              );
            }
          }
        } else {
          // Custom composition
          if (item.customComposition && item.customComposition.length > 0) {
            for (const comp of item.customComposition) {
              const product = await manager.findOne(Product, {
                where: { id: comp.productId },
              });

              if (!product) {
                throw new NotFoundException(
                  `Produit ${comp.productId} introuvable`,
                );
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
        totalAmount: createOrderDto.totalAmount,
        status: OrderStatus.PENDING,
        paymentStatus: PaymentStatus.PENDING,
      });

      const savedOrder = await manager.save(order);

      // 3. Créer les order_items
      for (const itemDto of createOrderDto.items) {
        const orderItem = manager.create(OrderItem, {
          orderId: savedOrder.id,
          productType: itemDto.productType ?? ProductType.BOUQUET,
          bouquetId: itemDto.bouquetId,
          bouquetName: itemDto.bouquetName,
          bouquetImage: itemDto.bouquetImage,
          customComposition: itemDto.customComposition,
          quantity: itemDto.quantity,
          unitPrice: itemDto.unitPrice,
          subtotal: itemDto.quantity * itemDto.unitPrice,
        });

        await manager.save(orderItem);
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

      // 4. Déduire le stock
      for (const item of createOrderDto.items) {
        if (item.productType === ProductType.BOUQUET) {
          const bouquet = await manager.findOne(Bouquet, {
            where: { id: item.bouquetId },
            relations: ['compositions'],
          });

          if (bouquet) {
            for (const comp of bouquet.compositions) {
              await manager.decrement(
                Product,
                { id: comp.productId },
                'stockQuantity',
                comp.quantity * item.quantity,
              );

              const product = await manager.findOne(Product, {
                where: { id: comp.productId },
              });
              if (
                product &&
                product.stockQuantity <= product.stockAlertThreshold
              ) {
                this.eventEmitter.emit(
                  LOW_STOCK_EVENT,
                  new LowStockEvent({
                    productId: product.id,
                    productName: product.name,
                    currentStock: product.stockQuantity,
                    threshold: product.stockAlertThreshold,
                  }),
                );
              }
            }
          }
        } else {
          if (item.customComposition && item.customComposition.length > 0) {
            for (const comp of item.customComposition) {
              await manager.decrement(
                Product,
                { id: comp.productId },
                'stockQuantity',
                comp.quantity,
              );

              const product = await manager.findOne(Product, {
                where: { id: comp.productId },
              });
              if (
                product &&
                product.stockQuantity <= product.stockAlertThreshold
              ) {
                this.eventEmitter.emit(
                  LOW_STOCK_EVENT,
                  new LowStockEvent({
                    productId: product.id,
                    productName: product.name,
                    currentStock: product.stockQuantity,
                    threshold: product.stockAlertThreshold,
                  }),
                );
              }
            }
          }
        }
      }
      const finalOrder = await manager.findOne(Order, {
        where: { id: savedOrder.id },
        relations: ['items'],
      });

      if (!finalOrder) {
        throw new NotFoundException(
          `Commande avec ID ${savedOrder.id} introuvable`,
        );
      }

      // TODO in prod
      //await this.sendOrderConfirmationEmail(savedOrder);

      this.logger.log(
        `Commande créée: ${finalOrder.orderNumber} - ${finalOrder.customerEmail} - ${finalOrder.totalAmount}€`,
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
        revenue: parseFloat(revenueToday?.total || '0'),
      },
      pending: pendingCount,
      preparing: preparingCount,
      ready: readyCount,
    };

    await this.redisService.set(cacheKey, stats, 60); // 1 min
    return stats;
  }

  /* private async sendOrderConfirmationEmail(order: Order): Promise<void> {
    const secureUrl = `${process.env.FRONTEND_CLIENT_URL}/order-confirmation/${order.order_number}?token=${order.verification_token}`;
 
    // Email avec lien sécurisé
    await this.emailService.sendOrderConfirmation({
      customerEmail: order.customer_email,
      customerName: order.customer_name,
      orderNumber: order.order_number,
      orderTotal: order.total,
      orderDate: new Date(order.created_at).toLocaleDateString('fr-FR'),
      secureUrl, // 👈 Lien avec token
    });
  } */
}
