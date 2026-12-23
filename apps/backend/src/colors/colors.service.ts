import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Color } from './entities/color.entity';
import { CreateColorDto } from './dto/create-color.dto';
import { UpdateColorDto } from './dto/update-color.dto';

export type PublicColor = Pick<Color, 'id' | 'name' | 'slug' | 'hex'>;
export type ColorWithCount = Omit<Color, 'generateSlug'> & { bouquetCount: number };

@Injectable()
export class ColorsService {
  private readonly logger = new Logger(ColorsService.name);

  constructor(
    @InjectRepository(Color)
    private readonly colorsRepository: Repository<Color>,
  ) {}

  // Public : couleurs actives, dans l'ordre d'affichage
  async findAllPublic(): Promise<PublicColor[]> {
    const colors = await this.colorsRepository.find({
      where: { isActive: true },
      order: { displayOrder: 'ASC', name: 'ASC' },
    });

    return colors.map(({ id, name, slug, hex }) => ({ id, name, slug, hex }));
  }

  // Admin : toutes les couleurs, avec le nombre de bouquets (tous statuts) qui les portent
  async findAll(): Promise<ColorWithCount[]> {
    const [colors, counts] = await Promise.all([
      this.colorsRepository.find({ order: { displayOrder: 'ASC', name: 'ASC' } }),
      this.colorsRepository.query(
        'SELECT color_id, COUNT(*) AS count FROM bouquet_colors GROUP BY color_id',
      ),
    ]);
    const byColor = new Map<string, number>(counts.map((row: { color_id: string; count: string }) => [row.color_id, Number(row.count)]));

    return colors.map((color) => ({ ...color, bouquetCount: byColor.get(color.id) ?? 0 }));
  }

  async findOne(id: string): Promise<Color> {
    const color = await this.colorsRepository.findOne({ where: { id } });

    if (!color) {
      throw new NotFoundException(`Couleur avec ID ${id} introuvable`);
    }

    return color;
  }

  async create(dto: CreateColorDto): Promise<Color> {
    const name = dto.name;
    const slug = slugifyName(name);

    await this.assertAvailable(name, slug);

    const raw = await this.colorsRepository
      .createQueryBuilder('color')
      .select('MAX(color.display_order)', 'maxOrder')
      .getRawOne<{ maxOrder: number | null }>();

    const color = await this.colorsRepository.save(
      this.colorsRepository.create({
        name,
        slug,
        hex: dto.hex,
        displayOrder: dto.displayOrder ?? (raw?.maxOrder ?? -1) + 1,
        isActive: dto.isActive ?? true,
      }),
    );
    this.logger.log(`Couleur créée: "${color.name}" (${color.hex})`);

    return color;
  }

  async update(id: string, dto: UpdateColorDto): Promise<Color> {
    const color = await this.findOne(id);

    if (dto.name !== undefined && dto.name !== color.name) {
      await this.assertAvailable(dto.name, undefined, id);
    }

    if (dto.isActive === false) await this.assertNotUsed(color);

    // Le nom change, pas le slug : les liens `colors[]=<slug>` déjà partagés restent valides
    await this.colorsRepository.update(id, dto);

    return this.findOne(id);
  }

  async activate(id: string): Promise<Color> {
    const color = await this.findOne(id);

    if (color.isActive) {
      throw new ConflictException(`La couleur "${color.name}" est déjà active`);
    }

    await this.colorsRepository.update(id, { isActive: true });

    return this.findOne(id);
  }

  // Pas de suppression définitive : une couleur se désactive, tant qu'aucun bouquet ne la porte
  async remove(id: string): Promise<{ message: string }> {
    const color = await this.findOne(id);

    await this.assertNotUsed(color);
    await this.colorsRepository.update(id, { isActive: false });
    this.logger.log(`Couleur désactivée: "${color.name}"`);

    return { message: `Couleur "${color.name}" désactivée avec succès` };
  }

  private async assertNotUsed(color: Color): Promise<void> {
    const rows: { count: string }[] = await this.colorsRepository.query(
      'SELECT COUNT(*) AS count FROM bouquet_colors WHERE color_id = $1',
      [color.id],
    );
    const count = Number(rows[0]?.count ?? 0);

    if (count > 0) {
      throw new ConflictException(
        `Impossible de désactiver "${color.name}" : ${count} bouquet${count > 1 ? 's la portent' : ' la porte'}. Retirez-la d'abord de ${count > 1 ? 'ces bouquets' : 'ce bouquet'}.`,
      );
    }
  }

  private async assertAvailable(name: string, slug?: string, excludeId?: string): Promise<void> {
    const query = this.colorsRepository.createQueryBuilder('color');
    query.where(slug ? '(color.name = :name OR color.slug = :slug)' : 'color.name = :name', {
      name,
      slug,
    });
    if (excludeId) query.andWhere('color.id != :excludeId', { excludeId });

    if ((await query.getCount()) > 0) {
      throw new ConflictException(`Une couleur "${name}" existe déjà`);
    }
  }
}

function slugifyName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replaceAll(/[̀-ͯ]/g, '')
    .replaceAll(/[^a-z0-9\s-]/g, '')
    .trim()
    .replaceAll(/[\s_]+/g, '-')
    .replaceAll(/-+/g, '-')
    .replaceAll(/^-|-$/g, '');
}
