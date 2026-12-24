export class PublicColorDto {
  id!: string;
  name!: string;
  slug!: string;
  hex!: string;
}

export class ColorDto extends PublicColorDto {
  displayOrder!: number;
  isActive!: boolean;
  createdAt!: Date;
  updatedAt?: Date;
}

export class ColorWithCountDto extends ColorDto {
  bouquetCount!: number;
}
