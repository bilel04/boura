import type { EntityManager } from 'typeorm';
import type { JobPayloads, JobType } from './job.types';

/**
 * Inscrit un travail dans la transaction qui le motive : la donnée et l'intention
 * d'envoyer existent ensemble, ou pas du tout.
 */
export async function enqueue<T extends JobType>(
  manager: EntityManager,
  type: T,
  payload: JobPayloads[T],
  dedupeKey?: string,
  /** Pas avant cette heure ; sans elle, dès que possible. */
  runAt?: Date,
): Promise<void> {
  if (!manager.queryRunner?.isTransactionActive) {
    throw new Error(`enqueue(${type}) doit être appelé dans une transaction`);
  }
  await manager.query(
    `INSERT INTO "jobs" ("type", "payload", "dedupe_key", "run_at") VALUES ($1, $2::jsonb, $3, COALESCE($4, now()))
     ON CONFLICT ("dedupe_key") DO NOTHING`,
    [type, JSON.stringify(payload), dedupeKey ?? null, runAt ?? null],
  );
}
