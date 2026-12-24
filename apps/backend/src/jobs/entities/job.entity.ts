import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { JobStatus, JobType } from '../job.types';

@Entity('jobs')
@Index('IDX_jobs_status_run_at', ['status', 'runAt'])
export class Job {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 40 })
  type!: JobType;

  @Column({ type: 'jsonb' })
  payload!: Record<string, string>;

  @Column({ type: 'varchar', length: 10, default: JobStatus.PENDING })
  status!: JobStatus;

  @Column({ type: 'int', default: 0 })
  attempts!: number;

  @Column({ type: 'timestamptz', name: 'run_at', default: () => 'now()' })
  runAt!: Date;

  @Column({ type: 'timestamptz', name: 'locked_until', nullable: true })
  lockedUntil?: Date | null;

  @Column({ type: 'text', name: 'last_error', nullable: true })
  lastError?: string | null;

  /** Empêche de mettre deux fois en file la même intention. */
  @Column({ type: 'varchar', name: 'dedupe_key', nullable: true, unique: true })
  dedupeKey?: string | null;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt!: Date;

  @Column({ type: 'timestamptz', name: 'finished_at', nullable: true })
  finishedAt?: Date | null;
}
