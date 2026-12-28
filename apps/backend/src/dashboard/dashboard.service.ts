import { Injectable } from '@nestjs/common';
import {
  SHOP_TIME_ZONE,
  shopDay,
  utcStartOfShopDaySql,
} from '../common/shop-day';
import { DeliveryType, OrderStatus } from '../orders/entities/order.entity';
import { TO_DELIVER_STATUSES } from '../orders/order-transitions';
import { DataSource } from 'typeorm';
import type {
  DashboardStatsDto,
  RecentOrderDto,
  WeeklySaleDto,
} from './dto/dashboard-stats.dto';

interface OrderCounts {
  today: string;
  yesterday: string;
  pending: string;
  preparing: string;
  ready: string;
  deliveries: string;
  low_stock: string;
}

const dayName = new Intl.DateTimeFormat('fr-TN', {
  weekday: 'short',
  timeZone: SHOP_TIME_ZONE,
});

@Injectable()
export class DashboardService {
  constructor(private readonly dataSource: DataSource) {}

  async getStats(now = new Date()): Promise<DashboardStatsDto> {
    const date = shopDay(now);
    const [counts, weeklySales, recentOrders] = await Promise.all([
      this.readOrderCounts(date),
      this.readWeeklySales(date),
      this.readRecentOrders(),
    ]);
    const today = weeklySales.at(-1)?.revenue ?? 0;
    const yesterday = weeklySales.at(-2)?.revenue ?? 0;

    return {
      today: {
        date,
        count: Number(counts.today),
        orderDelta: Number(counts.today) - Number(counts.yesterday),
        revenue: today,
        delta:
          yesterday <= 0
            ? null
            : Math.round(((today - yesterday) / yesterday) * 100),
      },
      pending: Number(counts.pending),
      preparing: Number(counts.preparing),
      ready: Number(counts.ready),
      toDeliverToday: Number(counts.deliveries),
      lowStockCount: Number(counts.low_stock),
      weeklySales,
      recentOrders,
    };
  }

  private async readOrderCounts(date: string): Promise<OrderCounts> {
    const [row] = await this.dataSource.query<OrderCounts[]>(
      `
      SELECT
        COUNT(*) FILTER (WHERE created_at >= ${utcStartOfShopDaySql('$1')}
                           AND created_at < ${utcStartOfShopDaySql('$1::date + 1')}
                           AND status <> $2) AS today,
        COUNT(*) FILTER (WHERE created_at >= ${utcStartOfShopDaySql('$1::date - 1')}
                           AND created_at < ${utcStartOfShopDaySql('$1')}
                           AND status <> $2) AS yesterday,
        COUNT(*) FILTER (WHERE status = $3) AS pending,
        COUNT(*) FILTER (WHERE status = $4) AS preparing,
        COUNT(*) FILTER (WHERE status = $5) AS ready,
        COUNT(*) FILTER (WHERE delivery_date = $1::date AND delivery_type = $6
                           AND status::text = ANY($7::text[])) AS deliveries,
        (SELECT COUNT(*) FROM products
         WHERE is_available AND stock_quantity <= stock_alert_threshold) AS low_stock
      FROM orders
    `,
      [
        date,
        OrderStatus.CANCELLED,
        OrderStatus.PENDING,
        OrderStatus.PREPARING,
        OrderStatus.READY,
        DeliveryType.LIVRAISON,
        TO_DELIVER_STATUSES,
      ],
    );
    return row;
  }

  private async readWeeklySales(date: string): Promise<WeeklySaleDto[]> {
    const rows = await this.dataSource.query<
      { date: string; orders: string; revenue: string }[]
    >(
      `
      WITH receipts AS (
        SELECT ((payment.paid_at AT TIME ZONE 'UTC') AT TIME ZONE '${SHOP_TIME_ZONE}')::date AS day,
               COUNT(DISTINCT payment.order_id) AS orders,
               SUM(payment.amount - COALESCE(payment.discount_amount, 0)) AS revenue
        FROM order_payments payment
        WHERE payment.paid_at >= ${utcStartOfShopDaySql('$1::date - 6')}
          AND payment.paid_at < ${utcStartOfShopDaySql('$1::date + 1')}
        GROUP BY 1
      ), refunds AS (
        SELECT ((refunded_at AT TIME ZONE 'UTC') AT TIME ZONE '${SHOP_TIME_ZONE}')::date AS day,
               SUM(amount) AS amount
        FROM order_refunds
        WHERE voided_at IS NULL
          AND refunded_at >= ${utcStartOfShopDaySql('$1::date - 6')}
          AND refunded_at < ${utcStartOfShopDaySql('$1::date + 1')}
        GROUP BY 1
      )
      SELECT ($1::date - 6 + days.day_offset)::text AS date,
             COALESCE(receipts.orders, 0) AS orders,
             COALESCE(receipts.revenue, 0) - COALESCE(refunds.amount, 0) AS revenue
      FROM generate_series(0, 6) AS days(day_offset)
      LEFT JOIN receipts ON receipts.day = $1::date - 6 + days.day_offset
      LEFT JOIN refunds ON refunds.day = $1::date - 6 + days.day_offset
      ORDER BY days.day_offset
    `,
      [date],
    );

    return rows.map((row) => ({
      date: row.date,
      day: dayName.format(new Date(`${row.date}T12:00:00Z`)),
      orders: Number(row.orders),
      revenue: Number(row.revenue),
    }));
  }

  private async readRecentOrders(): Promise<RecentOrderDto[]> {
    const rows = await this.dataSource.query<
      {
        id: string;
        order_number: string;
        customer_name: string;
        customer_email: string;
        customer_phone: string;
        delivery_zone?: string;
        delivery_type: DeliveryType;
        status: OrderStatus;
        payment_status: RecentOrderDto['paymentStatus'];
        total_amount: string;
        final_amount: string;
        created_at: Date;
        item_count: string;
      }[]
    >(`
      SELECT o.id, o.order_number, o.customer_name, o.customer_email, o.customer_phone,
             o.delivery_zone, o.delivery_type, o.status, o.payment_status, o.total_amount,
             COALESCE(o.final_amount, o.total_amount) AS final_amount,
             o.created_at AT TIME ZONE 'UTC' AS created_at,
             (SELECT COUNT(*) FROM order_items i WHERE i.order_id = o.id) AS item_count
      FROM orders o
      ORDER BY o.created_at DESC, o.id DESC
      LIMIT 5
    `);

    return rows.map((row) => ({
      id: row.id,
      orderNumber: row.order_number,
      customerName: row.customer_name,
      customerEmail: row.customer_email,
      customerPhone: row.customer_phone,
      deliveryZone: row.delivery_zone,
      deliveryType: row.delivery_type,
      status: row.status,
      paymentStatus: row.payment_status,
      totalAmount: Number(row.total_amount),
      finalAmount: Number(row.final_amount),
      itemCount: Number(row.item_count),
      createdAt: row.created_at.toISOString(),
    }));
  }
}
