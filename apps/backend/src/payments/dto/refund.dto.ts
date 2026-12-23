import { IsBoolean, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';
import { Transform } from 'class-transformer';

const trimmed = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateRefundDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01, { message: 'Le montant doit être supérieur à 0' })
  amount!: number;

  @Transform(trimmed)
  @IsString()
  @IsNotEmpty({ message: 'Le motif est obligatoire' })
  @MaxLength(500)
  reason!: string;

  @Transform(trimmed)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  handedTo?: string;

  @IsUUID()
  requestId!: string;

  /** Sur une commande « à rembourser » : rien d'autre ne sera rendu. */
  @IsOptional()
  @IsBoolean()
  closes?: boolean;
}

export class VoidRefundDto {
  @Transform(trimmed)
  @IsString()
  @IsNotEmpty({ message: 'Le motif est obligatoire' })
  @MaxLength(500)
  reason!: string;
}

/** Même exigence qu'une correction : un motif. */
export class CloseRefundDto extends VoidRefundDto {}
