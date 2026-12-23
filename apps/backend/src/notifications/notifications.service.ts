import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OnEvent } from '@nestjs/event-emitter';
import {
  Notification,
  NotificationType,
  NotificationPayload,
} from './entities/notification.entity';
import {
  OrderCreatedEvent,
  ORDER_CREATED_EVENT,
} from './events/order-created.event';
import {
  OrderCancelledEvent,
  ORDER_CANCELLED_EVENT,
} from './events/order-cancelled.event';
import { LowStockEvent, LOW_STOCK_EVENT } from './events/low-stock.event';
import {
  DraftOrderConfirmedEvent,
  DRAFT_ORDER_CONFIRMED_EVENT,
} from './events/order-confirmed.event';

import { NotificationsGateway } from './notifications.gateway';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly notificationsRepository: Repository<Notification>,
    private readonly gateway: NotificationsGateway,
  ) {}

  // ─── Listener EventEmitter2 ───────────────────────────────────────────────
  // Remplacer @OnEvent par @EventPattern (Kafka) le moment venu

  @OnEvent(ORDER_CREATED_EVENT, { async: true })
  async handleOrderCreated(event: OrderCreatedEvent): Promise<void> {
    const notification = await this.persist(
      NotificationType.NEW_ORDER,
      event.payload,
    );
    await this.gateway.broadcastToAdmins('notification:new', notification);
  }

  @OnEvent(ORDER_CANCELLED_EVENT, { async: true })
  async handleOrderCancelled(event: OrderCancelledEvent): Promise<void> {
    const notification = await this.persist(
      NotificationType.ORDER_CANCELLED,
      event.payload,
    );
    await this.gateway.broadcastToAdmins('notification:new', notification);
  }

  @OnEvent(LOW_STOCK_EVENT, { async: true })
  async handleLowStock(event: LowStockEvent): Promise<void> {
    const notification = await this.persist(
      NotificationType.LOW_STOCK,
      event.payload,
    );
    await this.gateway.broadcastToAdmins('notification:new', notification);
  }

  @OnEvent(DRAFT_ORDER_CONFIRMED_EVENT, { async: true })
  async handleDraftOrderConfirmed(
    event: DraftOrderConfirmedEvent,
  ): Promise<void> {
    const notification = await this.persist(
      NotificationType.DRAFT_ORDER_CONFIRMED,
      event.payload,
    );
    await this.gateway.broadcastToAdmins('notification:new', notification);
  }

  // ─── Persister ────────────────────────────────────────────────────────────

  private async persist(
    type: NotificationType,
    payload: NotificationPayload,
  ): Promise<Notification> {
    const notification = this.notificationsRepository.create({
      type,
      payload,
      readBy: [],
      expiresAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000), // expire au bout de 2 jours
    });
    return this.notificationsRepository.save(notification);
  }

  // ─── Requêtes ─────────────────────────────────────────────────────────────

  async inbox(adminId: string) {
    const notifications = await this.notificationsRepository
      .createQueryBuilder('n')
      .where('(n.expires_at IS NULL OR n.expires_at > CURRENT_TIMESTAMP)')
      .orderBy('n.created_at', 'DESC')
      .addOrderBy('n.id', 'DESC')
      .take(50)
      .getMany();

    return notifications.map(({ readBy, ...notification }) => ({
      ...notification,
      isRead: readBy?.includes(adminId) ?? false,
    }));
  }

  async findUnreadForAdmin(adminId: string): Promise<Notification[]> {
    return this.notificationsRepository
      .createQueryBuilder('n')
      .where('NOT (:adminId = ANY(n.read_by))', { adminId })
      .andWhere('(n.expires_at IS NULL OR n.expires_at > CURRENT_TIMESTAMP)')
      .orderBy('n.created_at', 'DESC')
      .getMany();
  }

  async markAsRead(id: string, adminId: string): Promise<void> {
    // Array append uniquement si pas déja présent — évite les doublons
    await this.notificationsRepository.query(
      `UPDATE notifications
       SET read_by = array_append(read_by, $1::uuid)
       WHERE id = $2
         AND NOT ($1::uuid = ANY(read_by))
         AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)`,
      [adminId, id],
    );
  }

  async markAllAsRead(adminId: string): Promise<void> {
    await this.notificationsRepository.query(
      `UPDATE notifications
       SET read_by = array_append(read_by, $1::uuid)
       WHERE NOT ($1::uuid = ANY(read_by))
         AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)`,
      [adminId],
    );
  }

  async countUnread(adminId: string): Promise<number> {
    return this.notificationsRepository
      .createQueryBuilder('n')
      .where('NOT (:adminId = ANY(n.read_by))', { adminId })
      .andWhere('(n.expires_at IS NULL OR n.expires_at > CURRENT_TIMESTAMP)')
      .getCount();
  }
}
