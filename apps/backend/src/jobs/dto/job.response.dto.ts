import { ApiProperty } from '@nestjs/swagger';
import { JobType } from '../job.types';

export class FailedJobDto {
  id!: string;

  @ApiProperty({ enum: JobType, enumName: 'JobType' })
  type!: JobType;

  reference!: string;
  lastError!: string | null;
  createdAt!: Date;
  failedAt!: Date;
}
