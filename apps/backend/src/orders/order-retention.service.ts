import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { DataSource } from 'typeorm';

export const RECIPIENT_RETENTION_DAYS = 90;
export const CONTACT_RETENTION_MONTHS = 12;
const EVERY_MS = 24 * 60 * 60 * 1000;

/**
 * La personne qui reçoit un cadeau n'a rien demandé : ce qui la désigne est
 * effacé après la fin de la commande. Les messages de contact, eux, sont supprimés.
 */
@Injectable()
export class OrderRetentionService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(OrderRetentionService.name);
  private timer?: NodeJS.Timeout;

  constructor(private readonly dataSource: DataSource) {}

  onApplicationBootstrap(): void {
    const run = () => {
      for (const erase of [() => this.eraseRecipients(), () => this.purgeContactMessages()]) {
        void erase().catch((error: unknown) => this.logger.error('Effacement impossible', error));
      }
    };
    this.timer = setInterval(run, EVERY_MS);
    this.timer.unref();
    run();
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  async purgeContactMessages(): Promise<void> {
    await this.dataSource.query(
      'DELETE FROM emails WHERE created_at < now() - make_interval(months => $1)',
      [CONTACT_RETENTION_MONTHS],
    );
  }

  async eraseRecipients(): Promise<void> {
    await this.dataSource.query(
      `UPDATE orders
       SET recipient_name = NULL, recipient_phone = NULL, card_message = NULL,
           delivery_address = NULL, delivery_notes = NULL
       WHERE is_gift AND closed_at < (now() AT TIME ZONE 'UTC') - make_interval(days => $1)
         AND (recipient_name IS NOT NULL OR recipient_phone IS NOT NULL OR card_message IS NOT NULL
              OR delivery_address IS NOT NULL OR delivery_notes IS NOT NULL)`,
      [RECIPIENT_RETENTION_DAYS],
    );
    // Un motif d'annulation est écrit à la main et peut nommer quelqu'un
    await this.dataSource.query(
      `UPDATE orders SET cancel_reason = NULL
       WHERE closed_at < (now() AT TIME ZONE 'UTC') - make_interval(days => $1) AND cancel_reason IS NOT NULL`,
      [RECIPIENT_RETENTION_DAYS],
    );
    // Le même motif est recopié dans la note de l'événement « annulée »
    await this.dataSource.query(
      `UPDATE orders SET status_history = (
         SELECT jsonb_agg(CASE WHEN e->>'status' = 'CANCELLED' THEN e - 'note' ELSE e END ORDER BY n)
         FROM jsonb_array_elements(status_history) WITH ORDINALITY AS t(e, n))
       WHERE closed_at < (now() AT TIME ZONE 'UTC') - make_interval(days => $1)
         AND jsonb_path_exists(status_history, '$[*] ? (@.status == "CANCELLED" && exists(@.note))')`,
      [RECIPIENT_RETENTION_DAYS],
    );
    // La personne qui a ouvert la porte non plus n'a rien demandé
    await this.dataSource.query(
      `UPDATE deliveries d
       SET delivered_to = NULL, failure_note = NULL
       FROM orders o
       WHERE o.id = d.order_id AND o.closed_at < (now() AT TIME ZONE 'UTC') - make_interval(days => $1)
         AND (d.delivered_to IS NOT NULL OR d.failure_note IS NOT NULL)`,
      [RECIPIENT_RETENTION_DAYS],
    );
    // L'expéditeur d'un mandat n'est pas toujours l'acheteur : même délai
    await this.dataSource.query(
      `UPDATE money_transfers t
       SET sender_name = NULL, country = NULL, reference = NULL
       FROM orders o
       WHERE o.id = t.order_id AND o.closed_at < (now() AT TIME ZONE 'UTC') - make_interval(days => $1)
         AND (t.sender_name IS NOT NULL OR t.country IS NOT NULL OR t.reference IS NOT NULL)`,
      [RECIPIENT_RETENTION_DAYS],
    );
  }
}
