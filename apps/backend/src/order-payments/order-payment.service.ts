import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import {
  OrderPayment,
  PaymentMethod,
  PaymentType,
} from '../orders/entities/order-payment.entity';
import { Order, OrderStatus } from '../orders/entities/order.entity';
import { PaymentStatus } from '../orders/enums/payment-status.enum';
import {
  CreateDepositDto,
  CreateOrderPaymentDto,
} from './dto/order-payments.dto';
import { RedisService } from 'src/redis/redis.service';

@Injectable()
export class OrderPaymentsService {
  private readonly logger = new Logger(OrderPaymentsService.name);

  constructor(
    @InjectRepository(OrderPayment)
    private readonly paymentsRepository: Repository<OrderPayment>,
    @InjectRepository(Order)
    private readonly ordersRepository: Repository<Order>,
    private readonly dataSource: DataSource,
    private readonly redisService: RedisService,
  ) {}

  // ─── Lister les paiements d'une commande ────────────────────────────────────

  async findByOrder(orderId: string): Promise<OrderPayment[]> {
    await this.findOrderOrFail(orderId);

    return this.paymentsRepository.find({
      where: { orderId },
      order: { paidAt: 'ASC' },
    });
  }

  // ─── Enregistrer un paiement (PAYMENT) ──────────────────────────────────────
  // Action manuelle admin — met à jour paid_amount et payment_status sur orders

  async recordPayment(
    orderId: string,
    dto: CreateOrderPaymentDto,
  ): Promise<OrderPayment> {
    return this.dataSource.transaction(async (manager) => {
      // Verrou pessimiste — empêche deux paiements concurrents sur la même commande.
      // loadEagerRelations: false évite le LEFT JOIN qui rend FOR UPDATE invalide sur PG.
      const order = await manager.findOne(Order, {
        where: { id: orderId },
        loadEagerRelations: false,
        lock: { mode: 'pessimistic_write' },
      });

      if (!order) {
        throw new NotFoundException(`Commande ${orderId} introuvable`);
      }
      if (order.status === OrderStatus.CANCELLED) {
        throw new BadRequestException(
          "Impossible d'enregistrer un paiement sur une commande annulée",
        );
      }

      if (order.status === OrderStatus.DRAFT) {
        throw new BadRequestException(
          "Utilisez l'endpoint acompte pour une commande DRAFT",
        );
      }

      // Validation : le paiement net ne doit pas dépasser le solde restant
      const remaining =
        Number.parseFloat(order.finalAmount?.toString() ?? '0') -
        Number.parseFloat(order.paidAmount?.toString() ?? '0');
      const netPayment = dto.amount - (dto.discountAmount ?? 0);

      if (netPayment > remaining + 0.01) {
        throw new BadRequestException(
          `Le montant net du paiement (${netPayment} TND) dépasse le solde restant (${remaining.toFixed(2)} TND)`,
        );
      }

      // 1. Créer le paiement — type toujours PAYMENT sur cet endpoint
      const payment = manager.create(OrderPayment, {
        orderId,
        amount: dto.amount,
        discountAmount: dto.discountAmount ?? 0,
        paymentMethod: dto.paymentMethod,
        paymentType: PaymentType.PAYMENT,
        paymentStatus: dto.paymentStatus,
        notes: dto.notes,
      });

      await manager.save(payment);

      // 2. Recalculer paid_amount et finalAmount depuis les agrégats DB
      const [sumResult, sumDiscounts] = await Promise.all([
        manager
          .createQueryBuilder(OrderPayment, 'p')
          .select('COALESCE(SUM(p.amount), 0)', 'total')
          .where('p.order_id = :orderId', { orderId })
          .getRawOne<{ total: string }>(),
        this.sumPaymentDiscounts(manager, orderId),
      ]);

      const newPaidAmount = Math.max(
        0,
        Number.parseFloat(sumResult?.total ?? '0') - sumDiscounts,
      );

      const newFinalAmount = Math.max(
        0,
        order.totalAmount - order.discountAmount - sumDiscounts,
      );

      await manager.update(Order, orderId, {
        paidAmount: newPaidAmount,
        finalAmount: newFinalAmount,
        paymentStatus: dto.paymentStatus,
      });

      this.logger.log(
        `Paiement enregistré — commande ${order.orderNumber} — montant: ${dto.amount} TND — remise: ${dto.discountAmount ?? 0} TND — final_amount: ${newFinalAmount} TND — statut: ${dto.paymentStatus}`,
      );

      const targetDate = new Date();
      const dateStr = targetDate.toISOString().slice(0, 10);

      this.redisService.del(`orders:daily-payments:${dateStr}`);
      this.redisService.del('dashboard:stats');

      return payment;
    });
  }

  // ─── Enregistrer un acompte sur commande DRAFT ───────────────────────────────
  // Toujours en CASH — action distincte du paiement normal

  async recordDeposit(
    orderId: string,
    dto: CreateDepositDto,
  ): Promise<OrderPayment> {
    return this.dataSource.transaction(async (manager) => {
      // Verrou pessimiste — même protection que recordPayment
      const order = await manager.findOne(Order, {
        where: { id: orderId },
        loadEagerRelations: false,
        lock: { mode: 'pessimistic_write' },
      });

      if (!order) {
        throw new NotFoundException(`Commande ${orderId} introuvable`);
      }

      if (order.status !== OrderStatus.DRAFT) {
        throw new BadRequestException(
          'Les acomptes sont réservés aux commandes en statut DRAFT',
        );
      }

      // 1. Créer l'acompte
      const payment = manager.create(OrderPayment, {
        orderId,
        amount: dto.amount,
        discountAmount: 0,
        paymentMethod: PaymentMethod.CASH,
        paymentType: PaymentType.DEPOSIT,
        paymentStatus: PaymentStatus.PARTIAL,
        notes: dto.notes,
      });

      await manager.save(payment);

      // 2. Recalculer paid_amount depuis les agrégats DB
      const depositSumResult = await manager
        .createQueryBuilder(OrderPayment, 'p')
        .select('COALESCE(SUM(p.amount), 0)', 'total')
        .where('p.order_id = :orderId', { orderId })
        .getRawOne<{ total: string }>();

      const newPaidAmount = Number.parseFloat(depositSumResult?.total ?? '0');

      // 3. Mettre à jour deposit_amount et paid_amount sur la commande
      await manager.update(Order, orderId, {
        depositAmount: newPaidAmount,
        paidAmount: newPaidAmount,
      });

      this.logger.log(
        `Acompte enregistré — commande ${order.orderNumber} — montant: ${dto.amount} TND (CASH)`,
      );

      const targetDate = new Date();
      const dateStr = targetDate.toISOString().slice(0, 10);

      this.redisService.del(`orders:daily-payments:${dateStr}`);
      this.redisService.del('dashboard:stats');

      return payment;
    });
  }

  // ─── Helpers ─────────────────────────────────────────────────────────────────

  private async findOrderOrFail(orderId: string): Promise<Order> {
    const order = await this.ordersRepository.findOne({
      where: { id: orderId },
    });
    if (!order) {
      throw new NotFoundException(`Commande ${orderId} introuvable`);
    }
    return order;
  }

  private async sumPaymentDiscounts(
    manager: EntityManager,
    orderId: string,
  ): Promise<number> {
    const result = await manager
      .createQueryBuilder(OrderPayment, 'p')
      .select('COALESCE(SUM(p.discount_amount), 0)', 'total')
      .where('p.order_id = :orderId', { orderId })
      .getRawOne<{ total: string }>();
    return Number.parseFloat(result?.total ?? '0');
  }
}
