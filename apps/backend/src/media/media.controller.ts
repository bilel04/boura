import {
  Controller,
  Post,
  Delete,
  UseInterceptors,
  UploadedFile,
  Body,
  Param,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../users/entities/user.entity';
import { MediaService } from './media.service';
import { UploadFileDto, UploadedFileResponseDto, BucketType } from './dto/upload-file.dto';

@ApiTags('media')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Post('upload')
  @ApiOperation({ summary: 'Upload un fichier image' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
        bucket: {
          type: 'string',
          enum: ['bouquets', 'categories', 'products'],
        },
        folder: {
          type: 'string',
        },
      },
      required: ['file', 'bucket'],
    },
  })
  @UseInterceptors(FileInterceptor('file'))
  @ApiCreatedResponse({ type: UploadedFileResponseDto })
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @Body() uploadFileDto: UploadFileDto,
  ): Promise<UploadedFileResponseDto> {
    return this.mediaService.uploadFile(
      file,
      uploadFileDto.bucket,
      uploadFileDto.folder,
    );
  }

  @Delete(':bucket/*path')
  @ApiOperation({ summary: 'Supprimer un fichier' })
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteFile(
    @Param('bucket') bucket: BucketType,
    @Param('path') segments: string[],
  ): Promise<void> {
    return this.mediaService.deleteFile(bucket, segments.join('/'));
  }
}