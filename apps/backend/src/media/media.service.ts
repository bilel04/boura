import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { getPublicUrl, getSupabaseConfig } from '../config/supabase.config';
import { UploadedFileResponseDto, BucketType } from './dto/upload-file.dto';

// Map magic bytes → canonical MIME type.
// This is the only source of truth for what constitutes an allowed image —
// independent of what the HTTP client declares in Content-Type.
const MAGIC_BYTES: Array<{ mime: string; minLength: number; check: (b: Buffer) => boolean }> = [
  {
    mime: 'image/jpeg',
    minLength: 3,
    check: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  {
    mime: 'image/png',
    minLength: 8,
    check: (b) =>
      b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
      b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a,
  },
  {
    mime: 'image/gif',
    minLength: 6,
    check: (b) =>
      b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38 &&
      (b[4] === 0x37 || b[4] === 0x39) && b[5] === 0x61,
  },
  {
    mime: 'image/webp',
    minLength: 12,
    check: (b) =>
      b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
      b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50,
  },
];

export function detectMimeType(buffer: Buffer): string | null {
  for (const { mime, minLength, check } of MAGIC_BYTES) {
    if (buffer.length >= minLength && check(buffer)) {
      return mime;
    }
  }
  return null;
}

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);
  private readonly supabase: SupabaseClient;
  private readonly config: ReturnType<typeof getSupabaseConfig>;

  constructor() {
    this.config = getSupabaseConfig();
    this.supabase = createClient(this.config.url, this.config.serviceRoleKey);
  }

  async uploadFile(
    file: Express.Multer.File,
    bucket: BucketType,
    folder?: string,
  ): Promise<UploadedFileResponseDto> {
    const detectedMime = this.validateFile(file);

    const timestamp = Date.now();
    const randomString = Math.random().toString(36).substring(7);
    const extension = detectedMime.split('/')[1]; // derive from detected type, not filename
    const fileName = `${timestamp}-${randomString}.${extension}`;
    const path = folder ? `${folder}/${fileName}` : fileName;

    try {
      const { data, error } = await this.supabase.storage
        .from(bucket)
        .upload(path, file.buffer, {
          contentType: detectedMime, // use verified MIME, not client-declared one
          upsert: false,
        });

      if (error) {
        throw new InternalServerErrorException(
          `Erreur upload Supabase: ${error.message}`,
        );
      }

      const publicUrl = getPublicUrl(bucket, data.path);

      return {
        url: publicUrl,
        path: data.path,
        bucket,
        size: file.size,
        mimeType: detectedMime,
      };
    } catch (error) {
      if (error instanceof InternalServerErrorException) {
        throw error;
      }
      throw new InternalServerErrorException(
        "Erreur lors de l'upload du fichier",
      );
    }
  }

  async deleteFile(bucket: BucketType, path: string): Promise<void> {
    try {
      const { error } = await this.supabase.storage.from(bucket).remove([path]);

      if (error) {
        throw new InternalServerErrorException(
          `Erreur suppression Supabase: ${error.message}`,
        );
      }
    } catch (error) {
      this.logger.error(`Exception lors de la suppression d'un fichier: ${error}`);
      throw new InternalServerErrorException(
        'Erreur lors de la suppression du fichier',
      );
    }
  }

  async getSignedUrl(
    bucket: BucketType,
    path: string,
    expiresIn: number = 3600,
  ): Promise<string> {
    try {
      const { data, error } = await this.supabase.storage
        .from(bucket)
        .createSignedUrl(path, expiresIn);

      if (error) {
        throw new InternalServerErrorException(
          `Erreur génération URL signée: ${error.message}`,
        );
      }

      return data.signedUrl;
    } catch (error) {
      this.logger.error(`Exception lors de l'obtention d'une URL signée : ${error}`);
      throw new InternalServerErrorException(
        "Erreur lors de la génération de l'URL signée",
      );
    }
  }

  /**
   * Validates size and detects MIME type from magic bytes (ignores client-declared Content-Type).
   * Returns the canonical MIME type to use for the upload.
   */
  private validateFile(file: Express.Multer.File): string {
    if (file.size > this.config.maxFileSize) {
      throw new BadRequestException(
        `Fichier trop volumineux. Taille max: ${this.config.maxFileSize / 1024 / 1024}MB`,
      );
    }

    const detectedMime = detectMimeType(file.buffer);

    // Normalise image/jpg → image/jpeg so the check works regardless of client header
    const normalised = detectedMime === 'image/jpg' ? 'image/jpeg' : detectedMime;

    if (!normalised || !this.config.allowedMimeTypes.includes(normalised)) {
      throw new BadRequestException(
        `Type de fichier non autorisé. Types acceptés: image/jpeg, image/png, image/webp, image/gif`,
      );
    }

    return normalised;
  }
}
