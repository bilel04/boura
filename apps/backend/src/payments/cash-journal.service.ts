import { SHOPS } from '../common/shop';
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { shopDay, utcStartOfShopDaySql } from '../common/shop-day';
import { OrderPayment, PaymentMethod, PaymentType } from '../orders/entities/order-payment.entity';
import { OrderRefund } from '../orders/entities/order-refund.entity';
import { Order, OrderStatus } from '../orders/entities/order.entity';
import { PaymentStatus } from '../orders/enums/payment-status.enum';
import { toRefundDto } from './to-refund-dto';
import { User } from '../users/entities/user.entity';
import { CashHandover } from './entities/cash-handover.entity';
import { toHandoverDto } from './handovers.service';
import { DailyPaymentItemDto, DailyPaymentsSummaryDto } from './dto/daily-payment.dto';

/** Ce qui a été encaissé un jour donné, à l'heure de la boutique. Lecture seule. */
const CASH_METHODS = [PaymentMethod.CASH, PaymentMethod.WESTERN_UNION, PaymentMethod.MONEYGRAM, PaymentMethod.MANDAT_POSTE];

@Injectable()
export class CashJournalService {
  constructor(
    @InjectRepository(OrderPayment)
    private readonly orderPaymentsRepository: Repository<OrderPayment>,
    @InjectRepository(OrderRefund)
    private readonly refundsRepository: Repository<OrderRefund>,
  ) {}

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
      .leftJoin('payment.courier', 'courier')
      .addSelect(['courier.id', 'courier.name'])
      .where(`payment.paid_at >= ${utcStartOfShopDaySql(':shopDate')}`, { shopDate: dateStr })
      .andWhere(`payment.paid_at < ${utcStartOfShopDaySql('CAST(:shopDate AS date) + 1')}`)
      .orderBy('payment.paid_at', 'DESC')
      .addOrderBy('payment.id', 'DESC')
      .getMany();

    // Les sorties d'espèces du jour ; les écritures annulées restent visibles, hors des totaux
    const refunds = await this.refundsRepository
      .createQueryBuilder('refund')
      .innerJoinAndSelect('refund.order', 'order')
      .where(`refund.refunded_at >= ${utcStartOfShopDaySql(':shopDate')}`, { shopDate: dateStr })
      .andWhere(`refund.refunded_at < ${utcStartOfShopDaySql('CAST(:shopDate AS date) + 1')}`)
      .orderBy('refund.refunded_at', 'DESC')
      .addOrderBy('refund.id', 'DESC')
      .getMany();
    // Ce qu'un livreur encaisse n'entre dans aucune caisse : sa remise, elle, y entre
    const handovers = await this.refundsRepository.manager
      .createQueryBuilder(CashHandover, 'handover')
      .where(`handover.received_at >= ${utcStartOfShopDaySql(':shopDate')}`, { shopDate: dateStr })
      .andWhere(`handover.received_at < ${utcStartOfShopDaySql('CAST(:shopDate AS date) + 1')}`)
      .orderBy('handover.received_at', 'DESC')
      .getMany();
    const people = [
      ...handovers.flatMap((handover) => [handover.courierId, handover.receivedBy]),
      ...[...payments, ...refunds].flatMap((entry) => entry.createdBy ?? []),
    ];
    const users = people.length
      ? await this.refundsRepository.manager.find(User, { where: { id: In([...new Set(people)]) }, select: { id: true, name: true } })
      : [];
    const names = new Map(users.map((user) => [user.id, user.name]));
    const recordedByName = (id?: string | null) => (id ? names.get(id) ?? null : null);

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
        (sum, payment) => sum + Math.round(payment.amount * 100)
          - Math.round((payment.discountAmount ?? 0) * 100),
        0,
      );

      const finalAmount =
        (order.finalAmount ?? order.totalAmount);
      // Une commande annulée ne doit plus rien
      const remainingAmount = order.status === OrderStatus.CANCELLED
        ? 0
        : Math.max(0, finalAmount - order.paidAmount);

      mappedOrders.push({
        id: order.id,
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        status: order.status,
        paymentStatus: lastPayment.paymentStatus,
        paymentMethod: lastPayment.paymentMethod,
        paymentType: lastPayment.paymentType,
        totalAmount: order.totalAmount,
        finalAmount,
        paidAmount: paidCents / 100,
        depositAmount: order.depositAmount,
        remainingAmount,
        paymentLabel,
        deliveryType: order.deliveryType,
        deliveryDate: order.deliveryDate,
        // Historique complet des paiements de la commande
        paymentHistory: orderPayments.map((p) => ({
          id: p.id,
          amount: p.amount - (p.discountAmount ?? 0),
          shop: p.shop,
          paymentMethod: p.paymentMethod,
          paymentType: p.paymentType,
          paymentStatus: p.paymentStatus,
          notes: p.notes,
          paidAt: p.paidAt,
          courierName: p.courier?.name ?? null,
          handedOver: p.courierId ? !!p.handoverId : null,
          recordedByName: recordedByName(p.createdBy),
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

    // ─── Sorties d'espèces du jour ─────────────────────────────────────────
    const refundedCents = refunds
      .filter((refund) => !refund.voidedAt)
      .reduce((sum, refund) => sum + Math.round(refund.amount * 100), 0);
    const cashBoxes = SHOPS.map((shop) => {
      const cashIn = payments
        // Un mandat est retiré en espèces à l'agence
        .filter((payment) => !payment.courierId && payment.shop === shop && CASH_METHODS.includes(payment.paymentMethod))
        .reduce((sum, p) => sum + Math.round(p.amount * 100) - Math.round((p.discountAmount ?? 0) * 100), 0)
        + handovers
          .filter((handover) => handover.shop === shop)
          .reduce((sum, handover) => sum + Math.round(handover.countedAmount * 100), 0);
      const refunded = refunds
        .filter((refund) => refund.shop === shop && !refund.voidedAt)
        .reduce((sum, refund) => sum + Math.round(refund.amount * 100), 0);
      // Une caisse peut finir négative : le remboursement sort parfois de l'autre boutique
      return { shop, cashIn: cashIn / 100, refunded: refunded / 100, netCash: (cashIn - refunded) / 100 };
    });
    const netCashCents = cashBoxes.reduce((sum, box) => sum + Math.round(box.netCash * 100), 0);

    const result: DailyPaymentsSummaryDto = {
      cashBoxes,
      totalRefunded: refundedCents / 100,
      netCollected: (fullyPaid + partiallyPaid - refundedCents) / 100,
      netCash: netCashCents / 100,
      withCouriers: await this.withCouriers(dateStr),
      handovers: handovers.map((handover) => toHandoverDto(handover, names)),
      refunds: refunds.map((refund) => ({
        ...toRefundDto(refund),
        orderNumber: refund.order.orderNumber,
        customerName: refund.order.customerName,
        recordedByName: recordedByName(refund.createdBy),
      })),
      date: dateStr,
      totalOrders: mappedOrders.length,
      totalCollected: (fullyPaid + partiallyPaid) / 100,
      fullyPaid: fullyPaid / 100,
      partiallyPaid: partiallyPaid / 100,
      orders: mappedOrders,
    };

    return result;
  }

  /** Espèces encaissées par les livreurs et pas encore remises à la fin de ce jour. */
  private async withCouriers(date: string): Promise<number> {
    const end = utcStartOfShopDaySql('CAST($1 AS date) + 1');
    const [row] = await this.refundsRepository.manager.query<{ total: string }[]>(
      `SELECT COALESCE(SUM(p.amount - COALESCE(p.discount_amount, 0)), 0) AS total
       FROM order_payments p
       LEFT JOIN cash_handovers h ON h.id = p.handover_id
       WHERE p.courier_id IS NOT NULL AND p.paid_at < ${end}
         AND (h.id IS NULL OR h.received_at >= ${end})`,
      [date],
    );
    return Number(row.total);
  }
}
