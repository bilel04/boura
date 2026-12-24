import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import {
  Notification,
  NotificationType,
  NotificationPayload,
} from './entities/notification.entity';
import { NotificationsGateway } from './notifications.gateway';

export type Notify = (type: NotificationType, payload: NotificationPayload) => Promise<void>;

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @InjectRepository(Notification)
    private readonly notificationsRepository: Repository<Notification>,
    private readonly gateway: NotificationsGateway,
    private readonly dataSource: DataSource,
  ) {}

  /** Après une écriture validée : un écran d'atelier qui ne reçoit rien relit de toute façon. */
  workshopChanged(): void {
    this.gateway.broadcastWorkshopChanged().catch(() => undefined);
  }

  // ─── Écriture ─────────────────────────────────────────────────────────────

  /**
   * Transaction métier avec ses alertes : elles sont enregistrées avec elle, et
   * diffusées seulement une fois l'enregistrement acquis.
   */
  async transaction<T>(work: (manager: EntityManager, notify: Notify) => Promise<T>): Promise<T> {
    const recorded: Notification[] = [];
    const result = await this.dataSource.transaction((manager) =>
      work(manager, async (type, payload) => {
        const repository = manager.getRepository(Notification);
        recorded.push(
          await repository.save(
            repository.create({
              type,
              payload,
              readBy: [],
              expiresAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000), // expire au bout de 2 jours
            }),
          ),
        );
      }),
    );
    // Une diffusion perdue n'est pas grave : l'alerte reste dans la liste
    for (const notification of recorded) {
      this.gateway
        .broadcastToAdmins('notification:new', notification)
        .catch((error: unknown) => this.logger.warn(`Diffusion impossible : ${String(error)}`));
    }
    return result;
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
