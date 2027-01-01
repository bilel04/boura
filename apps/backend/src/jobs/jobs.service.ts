import {
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { NotificationType } from '../notifications/entities/notification.entity';
import { NotificationsService } from '../notifications/notifications.service';
import type { FailedJobDto } from './dto/job.response.dto';
import { Job } from './entities/job.entity';
import { JobRegistry } from './job-registry';
import { JobStatus, JobType } from './job.types';

const MINUTE = 60_000;
// Reprises après un échec ; au-delà, abandon et alerte
export const RETRY_DELAYS_MS = [MINUTE, 5 * MINUTE, 15 * MINUTE, 60 * MINUTE, 240 * MINUTE];
const POLL_MS = 5_000;
const PURGE_EVERY_MS = 60 * MINUTE;
// Le verrou dure plus que l'exécution permise : personne ne reprend un envoi en cours
const LOCK_SECONDS = 120;
export const RUN_TIMEOUT_MS = 30_000;

interface ClaimedJob {
  id: string;
  type: JobType;
  payload: never;
  attempts: number;
  queuedAt: Date;
}

/**
 * Deux voies séparées : une échéance de paiement, qui rend une place, n'attend pas
 * qu'un e-mail lent soit parti.
 */
type Lane = 'deadlines' | 'messages';
const LANES: Lane[] = ['deadlines', 'messages'];
const DEADLINE_TYPE = JobType.PAYMENT_EXPIRY;

/** L'exécutant de la file, dans le processus de l'API : une tâche à la fois par voie. */
@Injectable()
export class JobsService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(JobsService.name);
  private readonly timers = new Map<Lane, NodeJS.Timeout>();
  private readonly current = new Map<Lane, Promise<void>>();
  private stopped = false;
  private purgedAt = 0;

  constructor(
    private readonly dataSource: DataSource,
    private readonly registry: JobRegistry,
    private readonly notifications: NotificationsService,
  ) {}

  onApplicationBootstrap(): void {
    for (const lane of LANES) this.schedule(lane, 0);
  }

  async onModuleDestroy(): Promise<void> {
    this.stopped = true;
    for (const timer of this.timers.values()) clearTimeout(timer);
    await Promise.all(this.current.values());
  }

  private schedule(lane: Lane, delay: number): void {
    const timer = setTimeout(() => {
      this.current.set(lane, this.tick(lane));
    }, delay);
    timer.unref();
    this.timers.set(lane, timer);
  }

  private async tick(lane: Lane): Promise<void> {
    try {
      if (lane === 'messages') await this.purgeIfDue();
      while (!this.stopped && (await this.runNext(lane))) {
        // tant qu'il reste des travaux dus
      }
    } catch (error) {
      this.logger.error('File de tâches interrompue', error);
    }
    if (!this.stopped) this.schedule(lane, POLL_MS);
  }

  /** Prend le plus ancien travail dû, d'une voie ou de toutes, et le traite. Faux quand il n'y en a plus. */
  async runNext(lane?: Lane): Promise<boolean> {
    const job = await this.claim(lane);
    if (!job) return false;

    try {
      // Un travail qui fait tomber le processus ne doit pas être repris sans fin
      if (job.attempts > RETRY_DELAYS_MS.length + 1) {
        throw new Error('Exécution interrompue à plusieurs reprises');
      }
      const handler = this.registry.get(job.type);
      if (!handler) throw new Error(`Aucun exécutant pour ${job.type}`);
      await this.withTimeout(handler.run(job.payload, { id: job.id, queuedAt: job.queuedAt }));
    } catch (error) {
      await this.fail(job, error as Error);
      return true;
    }

    // L'adresse d'une demande d'export ne sert plus une fois le lien parti
    await this.dataSource.query(
      `UPDATE "jobs" SET "status" = 'DONE', "finished_at" = now(), "locked_until" = NULL, "last_error" = NULL,
         "payload" = CASE WHEN "type" = $3 THEN '{}'::jsonb ELSE "payload" END
       WHERE "id" = $1 AND "status" = 'RUNNING' AND "attempts" = $2`,
      [job.id, job.attempts, JobType.DATA_EXPORT_LINK],
    );
    return true;
  }

  private async claim(lane?: Lane): Promise<ClaimedJob | undefined> {
    const deadlinesOnly = lane ? lane === 'deadlines' : null;
    // Un travail resté « en cours » après son verrou appartenait à un exécutant arrêté
    const rows = await this.dataSource.query<ClaimedJob[]>(
      `WITH "claimed" AS (
         UPDATE "jobs" SET "status" = 'RUNNING', "attempts" = "attempts" + 1,
           "locked_until" = now() + make_interval(secs => $1)
         WHERE "id" = (
           SELECT "id" FROM "jobs"
           WHERE (("status" = 'PENDING' AND "run_at" <= now())
              OR ("status" = 'RUNNING' AND "locked_until" < now()))
             AND ($2::boolean IS NULL OR ("type" = $3) = $2)
           ORDER BY "run_at", "created_at"
           FOR UPDATE SKIP LOCKED
           LIMIT 1
         )
         RETURNING "id", "type", "payload", "attempts", "created_at" AS "queuedAt"
       )
       SELECT * FROM "claimed"`,
      [LOCK_SECONDS, deadlinesOnly, DEADLINE_TYPE],
    );
    return rows[0];
  }

  private async withTimeout(run: Promise<void>): Promise<void> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Délai dépassé')), RUN_TIMEOUT_MS);
    });
    try {
      await Promise.race([run, timeout]);
    } finally {
      clearTimeout(timer);
    }
  }

  private async fail(job: ClaimedJob, error: Error): Promise<void> {
    const message = error.message.slice(0, 500);
    this.logger.warn(`${job.type} ${job.id}, essai ${job.attempts} : ${message}`);
    const delay = RETRY_DELAYS_MS[job.attempts - 1];

    if (delay !== undefined) {
      await this.dataSource.query(
        `UPDATE "jobs" SET "status" = 'PENDING', "locked_until" = NULL, "last_error" = $3,
           "run_at" = now() + make_interval(secs => $4)
         WHERE "id" = $1 AND "status" = 'RUNNING' AND "attempts" = $2`,
        [job.id, job.attempts, message, delay / 1000],
      );
      return;
    }

    const reference = this.registry.get(job.type)?.alertLabel ?? (await this.reference(job.type, job.payload));
    await this.notifications.transaction(async (manager, notify) => {
      const { affected } = await manager.update(
        Job,
        { id: job.id, status: JobStatus.RUNNING, attempts: job.attempts },
        { status: JobStatus.FAILED, lockedUntil: null, lastError: message, finishedAt: new Date() },
      );
      if (affected) {
        await notify(NotificationType.EMAIL_FAILED, { jobId: job.id, jobType: job.type, reference });
      }
    });
  }

  private async reference(type: JobType, payload: never): Promise<string> {
    try {
      return (await this.registry.get(type)?.describe(payload)) ?? type;
    } catch {
      return type;
    }
  }

  async findFailed(): Promise<FailedJobDto[]> {
    const jobs = await this.dataSource.getRepository(Job).find({
      where: { status: JobStatus.FAILED },
      order: { finishedAt: 'DESC' },
      take: 50,
    });
    return Promise.all(
      jobs.map(async (job) => ({
        id: job.id,
        type: job.type,
        reference: await this.reference(job.type, job.payload as never),
        lastError: job.lastError ?? null,
        createdAt: job.createdAt,
        failedAt: job.finishedAt!,
      })),
    );
  }

  /** « Relancer » : le travail repart de zéro, sans attendre. */
  async retry(id: string): Promise<void> {
    const { affected } = await this.dataSource.getRepository(Job).update(
      { id, status: JobStatus.FAILED },
      { status: JobStatus.PENDING, attempts: 0, runAt: new Date(), finishedAt: null },
    );
    if (!affected) throw new NotFoundException('Aucun envoi en échec avec cet identifiant');
  }

  private async purgeIfDue(): Promise<void> {
    if (Date.now() - this.purgedAt < PURGE_EVERY_MS) return;
    await this.purge();
    this.purgedAt = Date.now();
  }

  async purge(): Promise<void> {
    await this.dataSource.query(
      `DELETE FROM "jobs"
       WHERE ("status" = 'DONE' AND "finished_at" < now() - interval '7 days')
          OR ("status" = 'FAILED' AND "finished_at" < now() - interval '30 days')`,
    );
  }
}
