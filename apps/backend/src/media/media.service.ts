import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { getPublicUrl, getSupabaseConfig } from '../config/supabase.config';
import { UploadedFileResponseDto, BucketType } from './dto/upload-file.dto';

@Injectable()
export class MediaService {
  private readonly supabase: SupabaseClient;
  private readonly config: ReturnType<typeof getSupabaseConfig>;
  constructor() {
    this.config = getSupabaseConfig();
    this.supabase = createClient(this.config.url, this.config.serviceRoleKey);
  }

  /**
   * Upload un fichier vers Supabase Storage
   */
  async uploadFile(
    file: Express.Multer.File,
    bucket: BucketType,
    folder?: string,
  ): Promise<UploadedFileResponseDto> {
    // Validation
    this.validateFile(file);

    // Générer nom de fichier unique
    const timestamp = Date.now();
    const randomString = Math.random().toString(36).substring(7);
    const extension = file.originalname.split('.').pop();
    const fileName = `${timestamp}-${randomString}.${extension}`;

    // Construire le path
    const path = folder ? `${folder}/${fileName}` : fileName;

    try {
      // Upload vers Supabase
      const { data, error } = await this.supabase.storage
        .from(bucket)
        .upload(path, file.buffer, {
          contentType: file.mimetype,
          upsert: false,
        });

      if (error) {
        throw new InternalServerErrorException(
          `Erreur upload Supabase: ${error.message}`,
        );
      }

      // Générer URL publique
      const publicUrl = getPublicUrl(bucket, data.path);

      return {
        url: publicUrl,
        path: data.path,
        bucket,
        size: file.size,
        mimeType: file.mimetype,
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

  /**
   * Supprimer un fichier de Supabase Storage
   */
  async deleteFile(bucket: BucketType, path: string): Promise<void> {
    try {
      const { error } = await this.supabase.storage.from(bucket).remove([path]);

      if (error) {
        throw new InternalServerErrorException(
          `Erreur suppression Supabase: ${error.message}`,
        );
      }
    } catch (error) {
      console.log(`Exception lors de la suprression d'un fichier: ${error}`);
      throw new InternalServerErrorException(
        'Erreur lors de la suppression du fichier',
      );
    }
  }

  /**
   * Obtenir une URL signée temporaire (si besoin)
   */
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
      console.log(`Exception lors l'obtention d'un URL singée : ${error}`);
      throw new InternalServerErrorException(
        "Erreur lors de la génération de l'URL signée",
      );
    }
  }

  /**
   * Valider le fichier
   */
  private validateFile(file: Express.Multer.File): void {
    const config = getSupabaseConfig();
    // Vérifier taille
    if (file.size > this.config.maxFileSize) {
      throw new BadRequestException(
        `Fichier trop volumineux. Taille max: ${this.config.maxFileSize / 1024 / 1024}MB`,
      );
    }

    // Vérifier type MIME
    if (!this.config.allowedMimeTypes.includes(file.mimetype)) {
      throw new BadRequestException(
        `Type de fichier non autorisé. Types acceptés: ${this.config.allowedMimeTypes.join(', ')}`,
      );
    }
  }
}
