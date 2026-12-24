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
  BadRequestException,
  ParseEnumPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiCookieAuth, ApiBody, ApiConsumes, ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../users/entities/user.entity';
import { MediaService } from './media.service';
import { UploadFileDto, UploadedFileResponseDto, BucketType } from './dto/upload-file.dto';

@ApiTags('media')
@ApiCookieAuth()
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
  // Coupe l'envoi avant de tout garder en mémoire ; la limite de 5 Mo reste dite par le service
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 6 * 1024 * 1024, files: 1 } }))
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
    // La clé du stockage ouvre tous les buckets : seuls ceux des photos sont acceptés
    @Param('bucket', new ParseEnumPipe(BucketType)) bucket: BucketType,
    @Param('path') segments: string[],
  ): Promise<void> {
    // Les segments arrivent décodés : « ..%2F » en devient un seul qui contient « / »
    const path = segments.join('/');
    if (path.split(/[/\\]/).some((part) => ['', '.', '..'].includes(part))) {
      throw new BadRequestException('Chemin de fichier invalide');
    }
    return this.mediaService.deleteFile(bucket, path);
  }
}