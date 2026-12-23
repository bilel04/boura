import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationsModule } from '../notifications/notifications.module';
import { Job } from './entities/job.entity';
import { JobRegistry } from './job-registry';
import { JobsController } from './jobs.controller';
import { JobsService } from './jobs.service';

@Module({
  imports: [TypeOrmModule.forFeature([Job]), NotificationsModule],
  controllers: [JobsController],
  providers: [JobRegistry, JobsService],
  exports: [JobRegistry],
})
export class JobsModule {}
