import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, DataSource, Repository } from 'typeorm';
import { NotificationType } from '../notifications/entities/notification.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { StockService } from '../stock/stock.service';
import { ApplyDiscountDto } from './dto/apply-discount.dto';
import { FindAllOrdersDto } from './dto/find-all-orders.dto';
import type { PublicOrderDto } from './dto/order.response.dto';
import { PaginatedResponseDto } from './dto/paginated-orders.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { OrderItem } from './entities/order-item.entity';
import { Order, OrderStatus } from './entities/order.entity';
import { PaymentStatus } from './enums/payment-status.enum';
import { takeOrderStock } from './order-stock';
import { toPublicOrder } from './public-order';
import { createStatusEvent } from './status-history';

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
    private readonly dataSource: DataSource,
    private readonly notifications: NotificationsService,
    private readonly stock: StockService,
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
  ): Promise<PublicOrderDto | null> {
    const order = await this.ordersRepository.findOne({
      where: {
        orderNumber: orderNumber,
        verificationToken: verificationToken,
      },
      relations: ['items'],
    });
    return order && toPublicOrder(order);
  }

  /**
   * Récupérer commande par numéro + email (ALTERNATIVE)
   */
  async findByOrderNumberAndEmail(
    orderNumber: string,
    email: string,
  ): Promise<PublicOrderDto | null> {
    const order = await this.ordersRepository.findOne({
      where: {
        orderNumber: orderNumber,
        customerEmail: email.toLowerCase().trim(),
      },
      relations: ['items'],
    });
    return order && toPublicOrder(order);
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
      const baseCents = Math.round((order.finalAmount + order.discountAmount) * 100);
      const paidCents = Math.round(order.paidAmount * 100);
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

  async updateStatus(
    id: string,
    updateStatusDto: UpdateStatusDto,
  ): Promise<Order> {
    const newStatus = updateStatusDto.status;
    await this.notifications.transaction(async (manager, notify) => {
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
        await takeOrderStock(this.stock, manager, current, notify);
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
          await this.stock.returnForOrder(manager, current);
        }
      }
      await manager.update(Order, id, {
        status: newStatus,
        statusHistory: [
          ...(current.statusHistory ?? []),
          createStatusEvent(newStatus, notes),
        ],
      });
      const alert = {
        orderId: current.id,
        orderNumber: current.orderNumber,
        customerName: current.customerName,
        totalAmount: current.totalAmount,
      };
      if (newStatus === OrderStatus.CONFIRMED) {
        await notify(NotificationType.DRAFT_ORDER_CONFIRMED, alert);
      }
      if (newStatus === OrderStatus.CANCELLED) {
        await notify(NotificationType.ORDER_CANCELLED, alert);
      }
    });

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
}
