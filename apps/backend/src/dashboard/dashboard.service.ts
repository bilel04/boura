import { Injectable } from '@nestjs/common';
import { PaymentStatus } from 'src/orders/entities/order.entity';
import { DataSource } from 'typeorm';
import { RedisService } from '../redis/redis.service';
import {
  DashboardStatsDto,
  RecentOrderDto,
  WeeklySaleDto,
} from './dto/dashboard-stats.dto';

const CACHE_KEY = 'dashboard:stats';
const CACHE_TTL = 30;
const WEEKLY_DAYS = 7;
const RECENT_ORDERS_LIMIT = 5;

@Injectable()
export class DashboardService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly redisService: RedisService,
  ) {}

  async getStats(): Promise<DashboardStatsDto> {
    const cached = await this.redisService.get(CACHE_KEY);
    if (cached) return cached as DashboardStatsDto;

    // 3 lectures de vues en parallele — aucun calcul dans le service
    const [snapshot, weeklySales, recentOrders] = await Promise.all([
      this.readDashboardStats(),
      this.readWeeklySales(),
      this.readRecentOrders(),
    ]);

    const stats: DashboardStatsDto = {
      today: {
        count: snapshot.today_orders,
        revenue: snapshot.today_revenue,
        delta: this.calcDelta(
          snapshot.today_revenue,
          snapshot.yesterday_revenue,
        ),
      },
      pending: snapshot.pending_orders,
      preparing: snapshot.preparing_orders,
      ready: snapshot.ready_orders,
      lowStockCount: snapshot.low_stock_products,
      weeklySales,
      recentOrders,
    };

    await this.redisService.set(CACHE_KEY, stats, CACHE_TTL);
    return stats;
  }

  // --- Vue dashboard_stats --------------------------------------------------

  private async readDashboardStats(): Promise<{
    total_orders: number;
    pending_orders: number;
    preparing_orders: number;
    ready_orders: number;
    today_orders: number;
    today_revenue: number;
    yesterday_revenue: number;
    low_stock_products: number;
  }> {
    const rows = await this.dataSource.query<Record<string, string>[]>(
      'SELECT * FROM dashboard_stats',
    );
    const r = rows[0];
    return {
      total_orders: parseInt(r.total_orders, 10),
      pending_orders: parseInt(r.pending_orders, 10),
      preparing_orders: parseInt(r.preparing_orders, 10),
      ready_orders: parseInt(r.ready_orders, 10),
      today_orders: parseInt(r.today_orders, 10),
      today_revenue: parseFloat(r.today_revenue),
      yesterday_revenue: parseFloat(r.yesterday_revenue),
      low_stock_products: parseInt(r.low_stock_products, 10),
    };
  }

  // --- Vue weekly_sales ------------------------------------------------------

  private async readWeeklySales(): Promise<WeeklySaleDto[]> {
    const rows = await this.dataSource.query<
      { sale_date: string; order_count: string; revenue: string }[]
    >('SELECT sale_date::TEXT, order_count, revenue FROM weekly_sales');
    console.log('🚀 ~ file: dashboard.service.ts:128 ~ DashboardService ~ readWeeklySales ~ byDate:', rows);

    const byDate = new Map(
      rows.map((r) => [new Date(r.sale_date).toISOString().split('T')[0], r]),
    );

    // Garantit 7 entrees — jours sans commandes remplis a zero
    return Array.from({ length: WEEKLY_DAYS }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (WEEKLY_DAYS - 1 - i));
      const isoDate = d.toISOString().split('T')[0];
      const row = byDate.get(isoDate);
      console.log('🚀 ~ file: dashboard.service.ts:138 ~ DashboardService ~ readWeeklySales ~ day:', { isoDate, row });
      return {
        date: isoDate,
        day: d.toLocaleDateString('fr-FR', { weekday: 'short' }),
        orders: row ? parseInt(row.order_count, 10) : 0,
        revenue: row ? parseFloat(row.revenue) : 0,
      };
    });
  }

  // --- Vue recent_orders -----------------------------------------------------

  private async readRecentOrders(): Promise<RecentOrderDto[]> {
    const rows = await this.dataSource.query<
      {
        order_number: string;
        customer_name: string;
        customer_email: string;
        customer_phone: string;
        delivery_zone: string;
        status: string;
        payment_status: PaymentStatus;
        total_amount: string;
        created_at: string;
        item_count: string;
      }[]
    >(`SELECT * FROM recent_orders LIMIT ${RECENT_ORDERS_LIMIT}`);

    return rows.map((r) => ({
      orderNumber: r.order_number,
      customerName: r.customer_name,
      customerEmail: r.customer_email,
      customerPhone: r.customer_phone,
      deliveryZone: r.delivery_zone,
      status: r.status,
      paymentStatus: r.payment_status,
      totalAmount: parseFloat(r.total_amount),
      itemCount: parseInt(r.item_count, 10),
      createdAt: new Date(r.created_at).toISOString(),
    }));
  }

  // --- Helper ----------------------------------------------------------------

  private calcDelta(current: number, previous: number): number | null {
    if (previous === 0) return null;
    return Math.round(((current - previous) / previous) * 100);
  }
}
