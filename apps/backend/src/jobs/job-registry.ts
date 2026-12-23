import { Injectable } from '@nestjs/common';
import type { JobHandler, JobType } from './job.types';

/** Chaque module déclare ici comment traiter les travaux qu'il met en file. */
@Injectable()
export class JobRegistry {
  private readonly handlers = new Map<JobType, JobHandler<JobType>>();

  register<T extends JobType>(type: T, handler: JobHandler<T>): void {
    this.handlers.set(type, handler as unknown as JobHandler<JobType>);
  }

  get(type: JobType): JobHandler<JobType> | undefined {
    return this.handlers.get(type);
  }
}
