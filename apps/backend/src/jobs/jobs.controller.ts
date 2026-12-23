import { Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../users/entities/user.entity';
import { FailedJobDto } from './dto/job.response.dto';
import { JobsService } from './jobs.service';

@Controller('admin/jobs')
@Roles(Role.ADMIN)
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Get('failed')
  @ApiOkResponse({ type: [FailedJobDto] })
  findFailed(): Promise<FailedJobDto[]> {
    return this.jobsService.findFailed();
  }

  @Post(':id/retry')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Sans contenu' })
  retry(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.jobsService.retry(id);
  }
}
