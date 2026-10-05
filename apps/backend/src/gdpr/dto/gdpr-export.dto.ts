import { IsEmail, IsJWT, MaxLength } from 'class-validator';

export class RequestExportDto {
  @IsEmail({}, { message: 'Adresse e-mail invalide' })
  @MaxLength(254, { message: 'Adresse e-mail invalide' })
  email!: string;
}

export class DownloadExportDto {
  @IsJWT({ message: 'Lien invalide ou expiré' })
  token!: string;
}
