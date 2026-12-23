import { grossOrderAmount } from './payment-amounts';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, DeepPartial, EntityManager, Repository } from 'typeorm';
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

export interface SalePayment {
  amountCents: number;
  /** Total encaissé sur la commande, ce reçu compris. */
  totalPaidCents: number;
  status: PaymentStatus;
  method?: PaymentMethod;
  notes?: string;
}

/**
 * Seul service à écrire les reçus (`order_payments`) et les montants payés des
 * commandes.
 */
@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    @InjectRepository(OrderPayment)
    private readonly paymentsRepository: Repository<OrderPayment>,
    @InjectRepository(Order)
    private readonly ordersRepository: Repository<Order>,
    private readonly dataSource: DataSource,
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

      const remainingCents = Math.max(
        0,
        Math.round((order.finalAmount - order.paidAmount) * 100),
      );
      const settlementCents = Math.round(dto.amount * 100);
      const discountCents = Math.round((dto.discountAmount ?? 0) * 100);
      if (settlementCents <= discountCents || settlementCents > remainingCents) {
        throw new BadRequestException(
          'Le paiement doit être positif et le paiement avec remise ne peut pas dépasser le solde.',
        );
      }
      const paymentStatus = settlementCents === remainingCents
        ? PaymentStatus.PAID
        : PaymentStatus.PARTIAL;

      // 1. Créer le paiement — type toujours PAYMENT sur cet endpoint
      const payment = await this.write(manager, {
        orderId,
        amount: dto.amount,
        discountAmount: dto.discountAmount ?? 0,
        paymentMethod: dto.paymentMethod,
        paymentType: PaymentType.PAYMENT,
        paymentStatus,
        notes: dto.notes,
      });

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
        grossOrderAmount(order) - order.discountAmount - sumDiscounts,
      );

      await manager.update(Order, orderId, {
        paidAmount: newPaidAmount,
        finalAmount: newFinalAmount,
        paymentStatus,
      });

      this.logger.log(
        `Paiement enregistré — commande ${order.orderNumber} — montant: ${dto.amount} TND — remise: ${dto.discountAmount ?? 0} TND — final_amount: ${newFinalAmount} TND — statut: ${paymentStatus}`,
      );

      return payment;
    });
  }

  // ─── Enregistrer un acompte sur commande DRAFT ───────────────────────────────
  // Action distincte du paiement normal. Espèces par défaut pour les anciens clients.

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
      const payment = await this.write(manager, {
        orderId,
        amount: dto.amount,
        discountAmount: 0,
        paymentMethod: dto.paymentMethod ?? PaymentMethod.CASH,
        paymentType: PaymentType.DEPOSIT,
        paymentStatus: PaymentStatus.PARTIAL,
        notes: dto.notes,
      });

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
        `Acompte enregistré — commande ${order.orderNumber} — montant: ${dto.amount} TND (${payment.paymentMethod})`,
      );

      return payment;
    });
  }

  // ─── Encaisser à la vente ou à la confirmation ──────────────────────────────

  /** Reçu et total payé, dans la transaction de la vente. Sans montant, rien n'est écrit. */
  async collectAtSale(manager: EntityManager, orderId: string, sale: SalePayment): Promise<void> {
    if (sale.amountCents <= 0) return;
    await this.write(manager, {
      orderId,
      amount: sale.amountCents / 100,
      discountAmount: 0, // La remise de commande est déjà déduite du total.
      paymentMethod: sale.method ?? PaymentMethod.CASH,
      // Le type découle du statut calculé côté serveur
      paymentType: sale.status === PaymentStatus.PAID ? PaymentType.PAYMENT : PaymentType.DEPOSIT,
      paymentStatus: sale.status,
      notes: sale.notes,
    });
    await manager.update(Order, orderId, { paidAmount: sale.totalPaidCents / 100 });
  }

  // ─── Helpers ─────────────────────────────────────────────────────────────────

  private async write(
    manager: EntityManager,
    data: DeepPartial<OrderPayment>,
  ): Promise<OrderPayment> {
    const payment = manager.create(OrderPayment, data);
    await manager.save(payment);
    return payment;
  }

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
