import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { shopDay, utcStartOfShopDaySql } from '../common/shop-day';
import { OrderPayment, PaymentType } from '../orders/entities/order-payment.entity';
import { Order, OrderStatus } from '../orders/entities/order.entity';
import { PaymentStatus } from '../orders/enums/payment-status.enum';
import { DailyPaymentItemDto, DailyPaymentsSummaryDto } from './dto/daily-payment.dto';

/** Ce qui a été encaissé un jour donné, à l'heure de la boutique. Lecture seule. */
@Injectable()
export class CashJournalService {
  constructor(
    @InjectRepository(OrderPayment)
    private readonly orderPaymentsRepository: Repository<OrderPayment>,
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
        (sum, payment) => sum + Math.round(payment.amount * 100)
          - Math.round((payment.discountAmount ?? 0) * 100),
        0,
      );

      const finalAmount =
        (order.finalAmount ?? order.totalAmount);
      const remainingAmount = Math.max(0, finalAmount - order.paidAmount);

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
