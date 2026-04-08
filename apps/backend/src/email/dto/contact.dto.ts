import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ContactDto {
  @ApiProperty({
    description: 'Nom complet du contact',
    example: 'Mohamed Ben Ahmed',
  })
  @IsString()
  @IsNotEmpty({ message: 'Le nom est requis' })
  @MinLength(2, { message: 'Le nom doit contenir au moins 2 caractères' })
  @MaxLength(100, { message: 'Le nom ne peut pas dépasser 100 caractères' })
  name!: string;

  @ApiProperty({
    description: 'Adresse email du contact',
    example: 'contact@example.com',
  })
  @IsEmail({}, { message: "L'adresse email n'est pas valide" })
  @IsNotEmpty({ message: "L'email est requis" })
  email!: string;

  @ApiProperty({
    description: 'Numéro de téléphone (optionnel)',
    example: '+216 12 345 678',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(20, {
    message: 'Le numéro de téléphone ne peut pas dépasser 20 caractères',
  })
  phone!: string;

  @ApiProperty({
    description: 'Sujet du message',
    example: 'Demande de renseignements',
  })
  @IsString()
  @IsNotEmpty({ message: 'Le sujet est requis' })
  @MinLength(3, { message: 'Le sujet doit contenir au moins 3 caractères' })
  @MaxLength(200, { message: 'Le sujet ne peut pas dépasser 200 caractères' })
  subject!: string;

  @ApiProperty({
    description: 'Message du contact',
    example: "Bonjour, je souhaiterais avoir plus d'informations sur...",
  })
  @IsString()
  @IsNotEmpty({ message: 'Le message est requis' })
  @MinLength(10, { message: 'Le message doit contenir au moins 10 caractères' })
  @MaxLength(2000, {
    message: 'Le message ne peut pas dépasser 2000 caractères',
  })
  message!: string;
}
