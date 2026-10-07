export interface ColorSwatch {
  id: string;
  name: string;
  slug: string;
  hex: string;
}

export interface Color extends ColorSwatch {
  displayOrder: number;
  isActive: boolean;
  bouquetCount: number;
}
