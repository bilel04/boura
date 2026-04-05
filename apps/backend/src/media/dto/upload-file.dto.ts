import { IsString, IsOptional, IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export enum BucketType {
  BOUQUETS = 'bouquets',
  CATEGORIES = 'categories',
  PRODUCTS = 'products',
}

export class UploadFileDto {
  @ApiProperty({ enum: BucketType })
  @IsEnum(BucketType)
  bucket!: BucketType;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  folder?: string;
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