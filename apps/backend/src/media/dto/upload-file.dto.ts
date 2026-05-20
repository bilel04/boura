import { IsOptional, IsEnum, IsIn } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export enum BucketType {
  BOUQUETS = 'bouquets',
  CATEGORIES = 'categories',
  PRODUCTS = 'products',
}

export const ALLOWED_FOLDERS = ['bouquets', 'categories', 'products'] as const;
export type AllowedFolder = typeof ALLOWED_FOLDERS[number];

export class UploadFileDto {
  @ApiProperty({ enum: BucketType })
  @IsEnum(BucketType)
  bucket!: BucketType;

  @ApiProperty({ required: false, enum: ALLOWED_FOLDERS })
  @IsOptional()
  @IsIn(ALLOWED_FOLDERS, { message: `Dossier invalide. Valeurs acceptées : ${ALLOWED_FOLDERS.join(', ')}` })
  folder?: AllowedFolder;
}

export class UploadedFileResponseDto {
  @ApiProperty()
  url!: string;

  @ApiProperty()
  path!: string;

  @ApiProperty()
  bucket!: string;

  @ApiProperty()
  size!: number;

  @ApiProperty()
  mimeType!: string;
}