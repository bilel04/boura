import { Shop } from '../common/shop';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, DeepPartial, EntityManager, In, Repository } from 'typeorm';
import {
  OrderPayment,
  PaymentMethod,
  PaymentType,
} from '../orders/entities/order-payment.entity';
import { OrderRefund } from '../orders/entities/order-refund.entity';
import { Order, OrderStatus } from '../orders/entities/order.entity';
import { shopDay } from '../common/shop-day';
import { confirmPaidOrder } from './confirm-paid-order';
import { paymentStatusFor } from './payment-amounts';
import { CreateRefundDto } from './dto/refund.dto';
import { announce } from '../orders/order-notice';
import { PaymentStatus } from '../orders/enums/payment-status.enum';
import {
  CreateDepositDto,
  CreateOrderPaymentDto,
} from './dto/order-payments.dto';

export interface SalePayment {
  shop: Shop;
  amountCents: number;
  /** Total encaissé sur la commande, ce reçu compris. */
  totalPaidCents: number;
  status: PaymentStatus;
  method?: PaymentMethod;
  notes?: string;
  createdBy?: string | null;
}

export interface RefundEntry {
  shop?: Shop;
  amountCents: number;
  reason: string;
  requestId: string;
  handedTo?: string | null;
  createdBy?: string | null;
  closes?: boolean;
  /** Remboursement fait en annulant la commande : l'argent devient dû à cet instant. */
  cancelling?: boolean;
}

const cents = (amount: number) => Math.round(amount * 100);

/** Ce qui peut encore être rendu : l'encaissé, moins le déjà remboursé. */
export function refundableCents(order: Pick<Order, 'paidAmount' | 'refundedAmount'>): number {
  return Math.max(0, cents(order.paidAmount) - cents(order.refundedAmount ?? 0));
}

/**
 * Seul service à écrire les reçus (`order_payments`), les remboursements
 * (`order_refunds`) et les montants payés ou rendus des commandes.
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
    userId?: string,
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
      // Avant les contrôles d'état : la première saisie a pu solder la commande
      const replayed = await this.replayed(manager, orderId, dto.requestId, {
        paymentType: PaymentType.PAYMENT,
        amount: dto.amount,
        discountAmount: dto.discountAmount ?? 0,
        paymentMethod: dto.paymentMethod,
        shop: dto.shop,
      });
      if (replayed) return replayed;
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
      // Les deux sortes de remise portent sur les articles : la livraison reste due
      const itemsLeftCents = Math.round((order.finalAmount - (order.deliveryPrice ?? 0)) * 100);
      if (discountCents > Math.max(0, itemsLeftCents)) {
        throw new BadRequestException('La remise dépasse le montant des articles');
      }
      const paymentStatus = settlementCents === remainingCents
        ? PaymentStatus.PAID
        : PaymentStatus.PARTIAL;

      // 1. Créer le paiement — type toujours PAYMENT sur cet endpoint
      const payment = await this.write(manager, {
        orderId,
        amount: dto.amount,
        discountAmount: dto.discountAmount ?? 0,
        shop: dto.shop ?? order.shop,
        paymentMethod: dto.paymentMethod,
        paymentType: PaymentType.PAYMENT,
        paymentStatus,
        notes: dto.notes,
        createdBy: userId ?? null,
        requestId: dto.requestId ?? null,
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
        order.totalAmount - order.discountAmount - sumDiscounts,
      );

      await manager.update(Order, orderId, {
        paidAmount: newPaidAmount,
        finalAmount: newFinalAmount,
        paymentStatus,
      });
      if (paymentStatus === PaymentStatus.PAID && order.status === OrderStatus.AWAITING_PAYMENT) {
        await confirmPaidOrder(manager, orderId, userId);
      }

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
    userId?: string,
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

      const paymentMethod = dto.paymentMethod ?? PaymentMethod.CASH;
      const replayed = await this.replayed(manager, orderId, dto.requestId, {
        paymentType: PaymentType.DEPOSIT,
        amount: dto.amount,
        discountAmount: 0,
        paymentMethod,
        shop: dto.shop,
      });
      if (replayed) return replayed;

      if (order.status !== OrderStatus.DRAFT) {
        throw new BadRequestException(
          'Les acomptes sont réservés aux commandes en statut DRAFT',
        );
      }

      // Une pré-commande n'a pas d'article enregistré : son prix n'est connu que si le total
      // dépasse la livraison. Sinon, c'est la confirmation qui signale un trop-perçu
      const priced = cents(order.finalAmount) > cents(order.deliveryPrice ?? 0);
      const leftCents = Math.max(0, cents(order.finalAmount) - cents(order.paidAmount));
      if (priced && cents(dto.amount) > leftCents) {
        throw new BadRequestException(
          `L'acompte dépasse ce qui reste à payer (${(leftCents / 100).toFixed(2)} TND)`,
        );
      }

      // 1. Créer l'acompte
      const payment = await this.write(manager, {
        orderId,
        amount: dto.amount,
        discountAmount: 0,
        shop: dto.shop ?? order.shop,
        paymentMethod,
        paymentType: PaymentType.DEPOSIT,
        paymentStatus: PaymentStatus.PARTIAL,
        notes: dto.notes,
        createdBy: userId ?? null,
        requestId: dto.requestId ?? null,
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
      shop: sale.shop,
      amount: sale.amountCents / 100,
      discountAmount: 0, // La remise de commande est déjà déduite du total.
      paymentMethod: sale.method ?? PaymentMethod.CASH,
      // Le type découle du statut calculé côté serveur
      paymentType: sale.status === PaymentStatus.PAID ? PaymentType.PAYMENT : PaymentType.DEPOSIT,
      paymentStatus: sale.status,
      notes: sale.notes,
      createdBy: sale.createdBy ?? null,
    });
    await manager.update(Order, orderId, { paidAmount: sale.totalPaidCents / 100 });
  }

  /**
   * Mandat retiré à l'agence, sur une commande déjà verrouillée. Le montant reçu
   * est inscrit tel quel : trop ou sur une commande annulée, l'écart est à rendre.
   */
  async collectTransfer(
    manager: EntityManager, order: Order, amountCents: number, method: PaymentMethod, userId: string, shop?: Shop,
  ): Promise<OrderPayment> {
    const paidCents = cents(order.paidAmount) + amountCents;
    const status = paymentStatusFor(paidCents, cents(order.finalAmount));
    const payment = await this.write(manager, {
      orderId: order.id,
      shop: shop ?? order.shop,
      amount: amountCents / 100,
      discountAmount: 0,
      paymentMethod: method,
      paymentType: status === PaymentStatus.PAID ? PaymentType.PAYMENT : PaymentType.DEPOSIT,
      paymentStatus: status,
      createdBy: userId,
    });
    const cancelled = order.status === OrderStatus.CANCELLED;
    await manager.update(Order, order.id, {
      paidAmount: paidCents / 100,
      paymentStatus: status,
      ...(cancelled || paidCents > cents(order.finalAmount) ? { refundPending: true } : {}),
    });
    if (status === PaymentStatus.PAID) await confirmPaidOrder(manager, order.id, userId);
    return payment;
  }

  // ─── Livreurs ────────────────────────────────────────────────────────────────

  /**
   * Le solde exact, reçu à la porte : il reste chez le livreur jusqu'à sa remise.
   * La commande est déjà verrouillée, et le montant vérifié par l'appelant.
   */
  async collectByCourier(manager: EntityManager, order: Order, amountCents: number, courierId: string): Promise<void> {
    await this.write(manager, {
      orderId: order.id,
      // La caisse ne sera connue qu'à la remise : le journal ne compte pas cette ligne
      shop: order.shop,
      amount: amountCents / 100,
      discountAmount: 0,
      paymentMethod: PaymentMethod.CASH,
      paymentType: PaymentType.PAYMENT,
      paymentStatus: PaymentStatus.PAID,
      courierId,
      createdBy: courierId,
    });
    await manager.update(Order, order.id, {
      paidAmount: (cents(order.paidAmount) + amountCents) / 100,
      paymentStatus: PaymentStatus.PAID,
    });
  }

  /** Les reçus que solde une remise de caisse. */
  async settle(manager: EntityManager, paymentIds: string[], handoverId: string): Promise<void> {
    await manager.update(OrderPayment, { id: In(paymentIds) }, { handoverId });
  }

  // ─── Rembourser ──────────────────────────────────────────────────────────────

  async findRefunds(orderId: string): Promise<OrderRefund[]> {
    await this.findOrderOrFail(orderId);
    return this.dataSource.getRepository(OrderRefund).find({ where: { orderId }, order: { refundedAt: 'ASC' } });
  }

  /** Espèces rendues sur une commande livrée (réclamation) ou annulée. */
  async refund(orderId: string, dto: CreateRefundDto, userId: string): Promise<OrderRefund> {
    return this.dataSource.transaction(async (manager) => {
      const order = await this.lockOrder(manager, orderId);
      // Sous le verrou : un second envoi de la même validation trouve le premier
      const existing = await manager.findOne(OrderRefund, { where: { requestId: dto.requestId } });
      if (existing) {
        if (existing.orderId !== orderId || cents(existing.amount) !== cents(dto.amount)) {
          throw new ConflictException('Cette saisie a déjà servi à un autre remboursement');
        }
        if (dto.shop && existing.shop !== dto.shop) {
          throw new ConflictException(
            `Ce remboursement est déjà enregistré sur la caisse ${existing.shop === Shop.MIDOUN ? 'de Midoun' : 'de Houmt Souk'}`,
          );
        }
        return existing;
      }
      if (order.status !== OrderStatus.DELIVERED && order.status !== OrderStatus.CANCELLED) {
        // En cours de route, seul le trop-perçu se rend
        const excess = refundableCents(order) - cents(order.finalAmount);
        if (excess <= 0 || cents(dto.amount) > excess) {
          throw new BadRequestException(excess > 0
            ? `Seul le trop-perçu se rembourse avant la remise (${(excess / 100).toFixed(2)} TND)`
            : 'Seule une commande livrée ou annulée se rembourse');
        }
      }
      const refund = await this.writeRefund(manager, order, {
        amountCents: cents(dto.amount),
        reason: dto.reason,
        handedTo: dto.handedTo,
        requestId: dto.requestId,
        createdBy: userId,
        closes: dto.closes,
        shop: dto.shop,
      });
      await announce(manager, orderId, 'REFUNDED', { ref: refund.id, once: refund.id });
      return refund;
    });
  }

  /** Écrit un remboursement dans la transaction qui tient déjà la commande verrouillée. */
  async writeRefund(manager: EntityManager, order: Order, entry: RefundEntry): Promise<OrderRefund> {
    const available = refundableCents(order);
    if (entry.amountCents <= 0 || entry.amountCents > available) {
      throw new BadRequestException(
        `Le remboursement ne peut pas dépasser ce qui reste à rendre (${(available / 100).toFixed(2)} TND)`,
      );
    }
    const refund = await manager.save(manager.create(OrderRefund, {
      orderId: order.id,
      shop: entry.shop ?? order.shop,
      amount: entry.amountCents / 100,
      reason: entry.reason,
      handedTo: entry.handedTo || null,
      requestId: entry.requestId,
      createdBy: entry.createdBy ?? null,
      wasPending: entry.cancelling || order.refundPending,
    }));
    const refundedCents = cents(order.refundedAmount ?? 0) + entry.amountCents;
    const nothingLeft = entry.amountCents === available;
    // Une commande livrée payée en partie doit encore son solde : elle n'est pas « remboursée »
    const settled = entry.cancelling || order.status === OrderStatus.CANCELLED
      || paymentStatusFor(cents(order.paidAmount), cents(order.finalAmount)) === PaymentStatus.PAID;
    // Le trop-perçu d'une commande en cours est rendu quand il ne reste que son prix
    const excessReturned = order.status !== OrderStatus.CANCELLED
      && cents(order.paidAmount) > cents(order.finalAmount)
      && cents(order.paidAmount) - refundedCents <= cents(order.finalAmount);
    await manager.update(Order, order.id, {
      refundedAmount: refundedCents / 100,
      refundPending: order.refundPending && !nothingLeft && !entry.closes && !excessReturned,
      // Le reste à payer ne bouge pas : un remboursement n'efface pas un encaissement
      ...(nothingLeft && settled ? { paymentStatus: PaymentStatus.REFUNDED } : {}),
    });
    this.logger.log(`Remboursement — commande ${order.orderNumber} — ${entry.amountCents / 100} TND`);
    return refund;
  }

  /** Corrige une erreur de saisie, le jour même : après, la caisse du jour est close. */
  async voidRefund(orderId: string, refundId: string, reason: string, userId: string): Promise<OrderRefund> {
    return this.dataSource.transaction(async (manager) => {
      const order = await this.lockOrder(manager, orderId);
      const refund = await manager.findOne(OrderRefund, { where: { id: refundId, orderId } });
      if (!refund) throw new NotFoundException('Remboursement introuvable');
      if (refund.voidedAt) throw new BadRequestException('Cette écriture est déjà annulée');
      if (shopDay(refund.refundedAt) !== shopDay()) {
        throw new BadRequestException("Une écriture ne s'annule que le jour même");
      }
      await manager.update(OrderRefund, refund.id, { voidedAt: new Date(), voidedBy: userId, voidReason: reason });
      const refundedCents = Math.max(0, cents(order.refundedAmount) - cents(refund.amount));
      await manager.update(Order, order.id, {
        refundedAmount: refundedCents / 100,
        // On revient à la situation d'avant l'écriture : une commande sur laquelle
        // la boutique avait choisi de ne rien rendre ne redevient pas « à rembourser »
        refundPending: order.refundPending || refund.wasPending,
        ...(refund.wasPending
          ? { refundClosedReason: null, refundClosedBy: null, refundClosedAt: null }
          : {}),
        paymentStatus: paymentStatusFor(cents(order.paidAmount), cents(order.finalAmount)),
      });
      return manager.findOneByOrFail(OrderRefund, { id: refund.id });
    });
  }

  /** La boutique ne rendra rien de plus : sort la commande de « à rembourser », avec un motif. */
  async closeRefund(orderId: string, reason: string, userId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const order = await this.lockOrder(manager, orderId);
      if (!order.refundPending) {
        throw new BadRequestException("Cette commande n'est pas à rembourser");
      }
      await manager.update(Order, orderId, {
        refundPending: false,
        refundClosedReason: reason,
        refundClosedBy: userId,
        refundClosedAt: new Date(),
      });
      this.logger.log(`Clôture sans remboursement — commande ${order.orderNumber}`);
    });
  }

  // ─── Helpers ─────────────────────────────────────────────────────────────────

  private async lockOrder(manager: EntityManager, orderId: string): Promise<Order> {
    const order = await manager.findOne(Order, {
      where: { id: orderId },
      loadEagerRelations: false,
      lock: { mode: 'pessimistic_write' },
    });
    if (!order) throw new NotFoundException(`Commande ${orderId} introuvable`);
    return order;
  }

  /**
   * L'encaissement déjà écrit par cette même saisie, lu sous le verrou de la
   * commande : un second envoi trouve le premier au lieu d'en ajouter un.
   */
  private async replayed(
    manager: EntityManager,
    orderId: string,
    requestId: string | undefined,
    sent: Pick<OrderPayment, 'paymentType' | 'amount' | 'discountAmount' | 'paymentMethod'> & { shop?: Shop },
  ): Promise<OrderPayment | null> {
    if (!requestId) return null;
    const existing = await manager.findOne(OrderPayment, { where: { requestId } });
    if (!existing) return null;
    if (
      existing.orderId !== orderId
      || existing.paymentType !== sent.paymentType
      || existing.paymentMethod !== sent.paymentMethod
      || cents(existing.amount) !== cents(sent.amount)
      || cents(existing.discountAmount) !== cents(sent.discountAmount)
    ) {
      throw new ConflictException('Cette saisie a déjà servi à un autre encaissement');
    }
    if (sent.shop && existing.shop !== sent.shop) {
      throw new ConflictException(
        `Cet encaissement est déjà enregistré sur la caisse ${existing.shop === Shop.MIDOUN ? 'de Midoun' : 'de Houmt Souk'}`,
      );
    }
    return existing;
  }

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
