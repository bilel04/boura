import { OrderRefund } from './entities/order-refund.entity';
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { FindAllOrdersDto } from './dto/find-all-orders.dto';
import type { PublicOrderDto } from './dto/order.response.dto';
import type { OrderLookupDto } from './dto/lookup-order.dto';
import type { OrderCheckDto } from './dto/verify-order.dto';
import { PaginatedResponseDto } from './dto/paginated-orders.dto';
import { DeliveryType, Order, OrderSource, OrderStatus } from './entities/order.entity';
import { TO_DELIVER_STATUSES } from './order-transitions';
import { Delivery, DeliveryStatus } from '../deliveries/entities/delivery.entity';
import { tokenMatches } from './tracking-token.vault';
import { toPublicOrder } from './public-order';
import { trackingExpired } from './tracking-access';

/** Liste, détail et suivi public des commandes. Lecture seule. */
@Injectable()
export class OrderQueriesService {
  constructor(
    @InjectRepository(Order)
    private readonly ordersRepository: Repository<Order>,
  ) {}

  async findAllPaginated(
    dto: FindAllOrdersDto,
  ): Promise<PaginatedResponseDto<Order>> {
    const {
      status,
      paymentStatus,
      refundPending,
      toDeliver,
      shop,
      search,
      deliveryDateFrom,
      deliveryDateTo,
      clientRequestId,
      page = 1,
      limit = 10,
    } = dto;
    const skip = (page - 1) * limit;

    // Un envoi encore en traitement tient ce verrou : on attend sa fin avant de conclure qu'il n'existe pas
    if (clientRequestId) {
      await this.ordersRepository.manager.transaction((manager) =>
        manager.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [clientRequestId]),
      );
    }

    const qb = this.ordersRepository
      .createQueryBuilder('order')
      .leftJoinAndSelect('order.items', 'items')
      .orderBy('order.createdAt', 'DESC')
      .addOrderBy('order.id', 'DESC')
      .skip(skip)
      .take(limit);

    if (status) {
      qb.andWhere('order.status = :status', { status });
    }

    if (paymentStatus) {
      qb.andWhere('order.paymentStatus = :paymentStatus', { paymentStatus });
    }

    if (shop) {
      qb.andWhere('order.shop = :shop', { shop });
    }

    if (refundPending) {
      qb.andWhere('order.refundPending = true');
    }

    if (toDeliver) {
      qb.andWhere('order.deliveryType = :type AND order.status IN (:...remaining)', {
        type: DeliveryType.LIVRAISON,
        remaining: TO_DELIVER_STATUSES,
      });
    }

    if (deliveryDateFrom) {
      qb.andWhere('order.deliveryDate >= :deliveryDateFrom', {
        deliveryDateFrom,
      });
    }

    if (deliveryDateTo) {
      qb.andWhere('order.deliveryDate <= :deliveryDateTo', { deliveryDateTo });
    }

    if (clientRequestId) {
      qb.andWhere('order.clientRequestId = :clientRequestId', { clientRequestId });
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
    if (!orderNumber) return null;
    // Cherchée par son numéro seul : le jeton enregistré peut être chiffré
    const order = await this.ordersRepository.findOne({
      where: { orderNumber },
      relations: ['items'],
    });
    return order && tokenMatches(order.verificationToken, verificationToken) && !trackingExpired(order)
      ? this.publicView(order)
      : null;
  }

  async checkByNumberAndEmail(orderNumber: string, email: string): Promise<OrderCheckDto | null> {
    const order = await this.ordersRepository.findOne({
      where: { orderNumber, customerEmail: email.toLowerCase().trim() },
    });
    return order && !trackingExpired(order)
      ? { orderNumber: order.orderNumber, status: order.status, deliveryDate: order.deliveryDate ? String(order.deliveryDate) : null }
      : null;
  }

  /**
   * Retrouve un envoi dont la réponse s'est perdue, sans rien créer. Le verrou est
   * celui de la création : une commande en cours d'enregistrement est attendue.
   */
  async findSubmitted(clientRequestId: string, email: string): Promise<OrderLookupDto> {
    const order = await this.ordersRepository.manager.transaction(async (manager) => {
      await manager.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [clientRequestId]);
      return manager.findOne(Order, {
        where: { clientRequestId, customerEmail: email.toLowerCase().trim(), orderSource: OrderSource.APP },
        relations: ['items'],
      });
    });
    return { order: order && !trackingExpired(order) ? await this.publicView(order) : null };
  }

  private async publicView(order: Order): Promise<PublicOrderDto> {
    const delivery = order.status === OrderStatus.DELIVERED
      ? await this.ordersRepository.manager.findOne(Delivery, {
          where: { orderId: order.id, status: DeliveryStatus.DELIVERED },
        })
      : null;
    const refunds = await this.ordersRepository.manager.find(OrderRefund, {
      where: { orderId: order.id, voidedAt: IsNull() }, order: { refundedAt: 'ASC' },
    });
    return toPublicOrder(order, delivery, refunds);
  }
}
