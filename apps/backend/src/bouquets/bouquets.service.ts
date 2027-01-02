import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository, SelectQueryBuilder } from 'typeorm';
import { Category } from '../categories/entities/category.entity';
import { Product } from '../products/entities/product.entity';
import { AddCompositionDto } from './dto/add-composition.dto';
import { CreateBouquetDto } from './dto/create-bouquet.dto';
import { UpdateBouquetDto } from './dto/update-bouquet.dto';
import { BouquetComposition } from './entities/bouquet-composition.entity';
import { Bouquet, BouquetStatus } from './entities/bouquet.entity';
import { uniqueBouquetSlug } from './unique-slug';
import { BOUQUET_CHECKS, BouquetCheck, checkSql, NOT_RETIRED_SQL } from './quality';
import {
  budgetPriceSql,
  effectivePriceSql,
  parsePriceRanges,
  PriceRange,
  priceRangeCondition,
} from './effective-price';
import { FacetsCache } from './facets-cache';
import { PRICE_BANDS } from './price-bands';
import { Color } from '../colors/entities/color.entity';
import { isBeforeSameDayCutoff } from './same-day';
import { SettingsService } from '../settings/settings.service';
import { SettingKey } from '../settings/settings.definitions';
import { syncBouquetStock } from './stock-status';
import {
  POPULARITY_ORDERS_COUNT_SQL,
  POPULARITY_SINCE_PARAM,
  popularitySince,
  popularitySql,
} from './popularity';

const EFFECTIVE_PRICE_ALIAS = 'effective_price';
const SORT_PRICE_ALIAS = 'sort_price';
const POPULARITY_ALIAS = 'popularity';

export const BOUQUET_SORT_OPTIONS = [
  'price_asc',
  'price_desc',
  'name_asc',
  'name_desc',
  'newest',
  'popular',
] as const;

export type BouquetSortBy = (typeof BOUQUET_SORT_OPTIONS)[number];

type BouquetImages = { thumbnail?: string; main?: string } | null;

export interface SearchAdminItem {
  id: string;
  name: string;
  calculatedPrice: number;
  thumbnail: string | null;
}

export interface SearchAdminResult {
  data: SearchAdminItem[];
  pagination: { page: number; limit: number; total: number; hasMore: boolean };
}

// Filtres de la liste publique, communs à la liste et aux facettes
export interface BouquetFilters {
  search?: string;
  categories?: string[];
  minPrice?: number;
  maxPrice?: number;
  priceRanges?: PriceRange[];
  deliverableToday?: boolean;
  // Slugs de couleurs : un bouquet passe s'il porte au moins l'une d'elles
  colors?: string[];
}

interface FindAllParams extends BouquetFilters {
  page: number;
  limit: number;
  sortBy?: BouquetSortBy;
}

type FacetGroup = 'categories' | 'price' | 'deliverable' | 'colors';

export interface BouquetFacets {
  categories: { id: string; count: number }[];
  priceRanges: { range: string; label: string; count: number }[];
  // Couleurs actives portées par au moins un bouquet, avec leur code hexadécimal.
  // Un bouquet à deux couleurs compte dans chacune : la somme dépasse le total.
  colors: { id: string; name: string; slug: string; hex: string; count: number }[];
  // Bouquets livrables le jour même ; 0 après l'heure limite
  deliverableToday: number;
  // Faux tant que les commandes sont trop peu nombreuses : `popular` trie alors comme `newest`
  popularEnabled: boolean;
}

interface FindAllAdminParams {
  page: number;
  limit: number;
  search?: string;
  status?: BouquetStatus;
  categoryId?: string;
  sortBy?: string;
  order?: 'ASC' | 'DESC';
  check?: string;
  /** Les bouquets qui portent cette couleur, retirés compris. */
  colorId?: string;
  /** Les bouquets dont la composition contient ce produit, retirés compris. */
  productId?: string;
}

@Injectable()
export class BouquetsService {
  private readonly facetsCache = new FacetsCache<BouquetFacets>();

  private readonly logger = new Logger(BouquetsService.name);

  constructor(
    @InjectRepository(Bouquet)
    private readonly bouquetsRepository: Repository<Bouquet>,
    @InjectRepository(BouquetComposition)
    private readonly compositionsRepository: Repository<BouquetComposition>,
    @InjectRepository(Product)
    private readonly productsRepository: Repository<Product>,
    @InjectRepository(Category)
    private readonly categoriesRepository: Repository<Category>,
    private readonly settingsService: SettingsService,
    @InjectRepository(Color)
    private readonly colorsRepository: Repository<Color>,
  ) {}

  async findAllAdmin(params: FindAllAdminParams) {
    const {
      page = 1,
      limit = 10,
      search,
      status,
      categoryId,
      sortBy = 'created_at',
      order = 'DESC',
      check,
      colorId,
      productId,
    } = params;
    if (check && !BOUQUET_CHECKS.includes(check as BouquetCheck)) {
      throw new BadRequestException(`Vérification inconnue : "${check}"`);
    }

    const query = this.bouquetsRepository
      .createQueryBuilder('bouquet')
      .leftJoinAndSelect('bouquet.category', 'category')
      .leftJoinAndSelect('bouquet.compositions', 'compositions')
      .leftJoinAndSelect('compositions.product', 'product')
      .leftJoinAndSelect('bouquet.colors', 'colors');

    if (search) {
      query.andWhere(
        '(bouquet.name ILIKE :search OR bouquet.description ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    if (status) {
      query.andWhere('bouquet.status = :status', { status });
    }

    if (categoryId) {
      query.andWhere('bouquet.categoryId = :categoryId', { categoryId });
    }

    // EXISTS plutôt qu'un filtre sur la jointure : les bouquets gardent toutes
    // leurs couleurs et toute leur composition
    if (colorId) {
      query.andWhere(
        'EXISTS (SELECT 1 FROM bouquet_colors bc WHERE bc.bouquet_id = bouquet.id AND bc.color_id = :colorId)',
        { colorId },
      );
    }

    if (productId) {
      query.andWhere(
        'EXISTS (SELECT 1 FROM bouquet_compositions line WHERE line.bouquet_id = bouquet.id AND line.product_id = :productId)',
        { productId },
      );
    }

    if (check) {
      query.andWhere(NOT_RETIRED_SQL).andWhere(checkSql(check as BouquetCheck));
    }

    const sortMap: Record<string, string> = {
      name: 'bouquet.name',
      price: 'bouquet.price',
      created_at: 'bouquet.createdAt',
    };

    if (sortBy === 'price') {
      query.addSelect(effectivePriceSql('bouquet'), EFFECTIVE_PRICE_ALIAS)
        .orderBy(EFFECTIVE_PRICE_ALIAS, order, 'NULLS LAST');
    } else {
      query.orderBy(sortMap[sortBy] ?? 'bouquet.createdAt', order);
    }
    query.addOrderBy('bouquet.id', 'ASC');

    const skip = (page - 1) * limit;
    query.skip(skip).take(limit);

    const [data, total] = await query.getManyAndCount();
    await this.applySameDayCutoff(data);

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /** Le nombre de fiches à vérifier, par sujet. Un bouquet peut compter dans plusieurs. */
  async catalogQuality(): Promise<Record<BouquetCheck, number>> {
    const query = this.bouquetsRepository.createQueryBuilder('bouquet').select([]);
    for (const check of BOUQUET_CHECKS) {
      query.addSelect(`COUNT(*) FILTER (WHERE ${checkSql(check)})`, check);
    }
    const counts = await query.where(NOT_RETIRED_SQL).getRawOne<Record<string, string>>();
    return Object.fromEntries(
      BOUQUET_CHECKS.map((check) => [check, Number(counts?.[check] ?? 0)]),
    ) as Record<BouquetCheck, number>;
  }

  async findAllPaginated(params: FindAllParams) {
    const { page = 1, limit = 12 } = params;
    let { sortBy = 'newest' } = params;

    const settings = await this.settingsService.getAll();

    // Repli (D5) : trop peu de commandes pour que « populaire » ait un sens
    if (sortBy === 'popular' && !(await this.isPopularityEnabled(settings))) {
      sortBy = 'newest';
    }

    const cutoffHour = settings.sameDayCutoffHour;
    const query = this.filteredQuery(params, cutoffHour).addSelect(
      effectivePriceSql('bouquet'),
      EFFECTIVE_PRICE_ALIAS,
    );

    // Tri
    switch (sortBy) {
      case 'popular':
        // Ex æquo, dont les bouquets jamais commandés, départagés du plus récent au plus ancien
        query
          .addSelect(popularitySql('bouquet'), POPULARITY_ALIAS)
          .setParameter(
            POPULARITY_SINCE_PARAM,
            popularitySince(settings.popularityWindowDays),
          )
          .orderBy(POPULARITY_ALIAS, 'DESC')
          .addOrderBy('bouquet.created_at', 'DESC')
          .addOrderBy('bouquet.id', 'ASC');
        break;
      case 'price_asc':
        // Un prix inconnu, 0 compris, reste à la fin dans les deux sens
        query
          .addSelect(budgetPriceSql('bouquet'), SORT_PRICE_ALIAS)
          .orderBy(SORT_PRICE_ALIAS, 'ASC', 'NULLS LAST')
          .addOrderBy('bouquet.id', 'ASC');
        break;
      case 'price_desc':
        // Un prix inconnu, 0 compris, reste à la fin dans les deux sens
        query
          .addSelect(budgetPriceSql('bouquet'), SORT_PRICE_ALIAS)
          .orderBy(SORT_PRICE_ALIAS, 'DESC', 'NULLS LAST')
          .addOrderBy('bouquet.id', 'ASC');
        break;
      case 'name_asc':
        query.orderBy('bouquet.name', 'ASC').addOrderBy('bouquet.id', 'ASC');
        break;
      case 'name_desc':
        query.orderBy('bouquet.name', 'DESC').addOrderBy('bouquet.id', 'ASC');
        break;
      case 'newest':
      default:
        query.orderBy('bouquet.created_at', 'DESC').addOrderBy('bouquet.id', 'ASC');
        break;
    }

    // Pagination
    const skip = (page - 1) * limit;
    query.skip(skip).take(limit);

    // Exécuter
    const [{ entities, raw }, total] = await Promise.all([
      query.getRawAndEntities<Record<string, string | null>>(),
      query.getCount(),
    ]);

    // Sans jointure, une ligne brute correspond à une entité, dans le même ordre.
    // Prix inconnu (NULL) : effectivePrice reste absent de la réponse.
    const data = entities.map((bouquet, index) => {
      const price = raw[index]?.[EFFECTIVE_PRICE_ALIAS];
      bouquet.sameDayCutoffHour = cutoffHour;
      bouquet.sqlEffectivePrice = price === null || price === undefined ? undefined : Number(price);
      return bouquet;
    });

    const totalPages = Math.ceil(total / limit);

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasMore: page < totalPages,
      },
    };
  }

  /**
   * Bouquets disponibles qui passent les filtres. `omit` écarte le filtre d'un
   * groupe : c'est la règle des facettes, le compteur d'un groupe ignore son
   * propre filtre et applique tous les autres.
   */
  private filteredQuery(filters: BouquetFilters, cutoffHour: number, omit?: FacetGroup) {
    const { search, categories, minPrice, maxPrice, priceRanges, deliverableToday, colors } =
      filters;

    const query = this.bouquetsRepository
      .createQueryBuilder('bouquet')
      .where('bouquet.status = :status', { status: BouquetStatus.AVAILABLE });

    if (search) {
      query.andWhere(
        '(bouquet.name ILIKE :search OR bouquet.description ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    if (omit !== 'categories' && categories && categories.length > 0) {
      query.andWhere('bouquet.category IN (:...categories)', { categories });
    }

    // Au moins une des couleurs (OU entre couleurs). Un slug inconnu ne correspond à rien.
    if (omit !== 'colors' && colors && colors.length > 0) {
      query.andWhere(
        `EXISTS (
          SELECT 1 FROM bouquet_colors bc
          JOIN colors c ON c.id = bc.color_id
          WHERE bc.bouquet_id = bouquet.id AND c.slug IN (:...colors)
        )`,
        { colors },
      );
    }

    if (omit !== 'price') this.restrictToPrice(query, { minPrice, maxPrice, priceRanges });

    if (omit !== 'deliverable' && deliverableToday) {
      this.restrictToDeliverableToday(query, cutoffHour);
    }

    return query;
  }

  // Filtre prix, sur le prix effectif (prix saisi ou somme des compositions). Il est
  // calculé une fois par bouquet, quel que soit le nombre de bornes et de tranches ;
  // `OFFSET 0` empêche PostgreSQL de recopier la somme dans chaque condition.
  private restrictToPrice(
    query: SelectQueryBuilder<Bouquet>,
    { minPrice, maxPrice, priceRanges }: Pick<BouquetFilters, 'minPrice' | 'maxPrice' | 'priceRanges'>,
  ): void {
    const conditions: string[] = [];
    const parameters: Record<string, number> = {};

    if (minPrice !== undefined) {
      conditions.push('effective.value >= :minPrice');
      parameters.minPrice = minPrice;
    }
    if (maxPrice !== undefined) {
      conditions.push('effective.value <= :maxPrice');
      parameters.maxPrice = maxPrice;
    }
    // Tranches cochées ensemble : un bouquet passe s'il est dans l'une d'elles
    if (priceRanges && priceRanges.length > 0) {
      const ranges = priceRanges.map((range, index) => {
        const { sql, values } = priceRangeCondition('effective.value', range, `range${index}`);
        Object.assign(parameters, values);
        return sql;
      });
      conditions.push(`(${ranges.join(' OR ')})`);
    }
    if (!conditions.length) return;

    query.andWhere(
      `EXISTS (
        SELECT 1 FROM (SELECT ${budgetPriceSql('bouquet')} AS value OFFSET 0) AS effective
        WHERE ${conditions.join(' AND ')}
      )`,
      parameters,
    );
  }

  /**
   * Renseigne l'heure limite du jour réglée dans l'admin sur les bouquets renvoyés,
   * pour que `Bouquet.deliverableToday` (accesseur synchrone) l'utilise.
   */
  private async applySameDayCutoff(bouquets: Bouquet[]): Promise<void> {
    const cutoffHour = await this.settingsService.get('sameDayCutoffHour');
    for (const bouquet of bouquets) bouquet.sameDayCutoffHour = cutoffHour;
  }

  // Même règle que `Bouquet.deliverableToday` ; le statut `available` est déjà exigé
  private restrictToDeliverableToday(query: SelectQueryBuilder<Bouquet>, cutoffHour: number): void {
    query.andWhere('bouquet.sameDayDelivery = true');
    if (!isBeforeSameDayCutoff(cutoffHour)) query.andWhere('1 = 0');
  }

  /**
   * Le tri par popularité n'est proposé qu'à partir du réglage `popularityMinOrders`
   * commandes comptées (décision D5). Le seuil porte sur toute la boutique, pas
   * sur la sélection de filtres en cours.
   */
  async isPopularityEnabled(
    settings?: Pick<Record<SettingKey, number>, 'popularityWindowDays' | 'popularityMinOrders'>,
  ): Promise<boolean> {
    const { popularityWindowDays, popularityMinOrders } =
      settings ?? (await this.settingsService.getAll());
    const rows: { count: string }[] = await this.bouquetsRepository.query(
      POPULARITY_ORDERS_COUNT_SQL,
      [popularitySince(popularityWindowDays)],
    );
    return Number(rows[0]?.count ?? 0) >= popularityMinOrders;
  }

  // Public: compteurs à côté de chaque filtre, pour la même combinaison de filtres
  async getFacets(filters: BouquetFilters): Promise<BouquetFacets> {
    const settings = await this.settingsService.getAll();
    const cutoffHour = settings.sameDayCutoffHour;
    // Tout ce qui change le résultat, hors données : un réglage modifié vaut aussitôt
    const key = JSON.stringify([
      filters,
      cutoffHour,
      isBeforeSameDayCutoff(cutoffHour),
      settings.popularityWindowDays,
      settings.popularityMinOrders,
    ]);
    return this.facetsCache.get(key, () => this.computeFacets(filters, settings));
  }

  // Une requête après l'autre : un calcul n'occupe qu'une connexion du pool
  private async computeFacets(
    filters: BouquetFilters,
    settings: Record<SettingKey, number>,
  ): Promise<BouquetFacets> {
    const cutoffHour = settings.sameDayCutoffHour;

    const categoryRows = await this.filteredQuery(filters, cutoffHour, 'categories')
      .select('bouquet.category_id', 'id')
      .addSelect('COUNT(*)', 'count')
      .groupBy('bouquet.category_id')
      .getRawMany<{ id: string; count: string }>();

    const bandRow = await this.countPriceBands(filters, cutoffHour);

    const deliverableQuery = this.filteredQuery(filters, cutoffHour, 'deliverable');
    this.restrictToDeliverableToday(deliverableQuery, cutoffHour);
    const deliverableToday = await deliverableQuery.getCount();

    const popularEnabled = await this.isPopularityEnabled(settings);
    const colorRows = await this.countColors(filters, cutoffHour);

    return {
      categories: categoryRows.map((row) => ({ id: row.id, count: Number(row.count) })),
      priceRanges: PRICE_BANDS.map((band, index) => ({
        range: band.range,
        label: band.label,
        count: Number(bandRow?.[`band${index}`] ?? 0),
      })),
      colors: colorRows,
      deliverableToday,
      popularEnabled,
    };
  }

  /**
   * Une seule ligne, un COUNT ... FILTER par tranche. La requête des bouquets retenus
   * est englobée pour ne calculer leur prix qu'une fois.
   */
  private async countPriceBands(
    filters: BouquetFilters,
    cutoffHour: number,
  ): Promise<Record<string, string> | undefined> {
    const [sql, parameters] = this.filteredQuery(filters, cutoffHour, 'price')
      .select(budgetPriceSql('bouquet'), 'value')
      .getQueryAndParameters();

    // Les bornes viennent de `PRICE_BANDS`, jamais de la requête
    const counts = PRICE_BANDS.map((band, index) => {
      const [{ min, max }] = parsePriceRanges(band.range);
      const bounds = [
        min === undefined ? undefined : `filtered.value >= ${min}`,
        max === undefined ? undefined : `filtered.value <= ${max}`,
      ].filter(Boolean);
      return `COUNT(*) FILTER (WHERE ${bounds.join(' AND ')}) AS band${index}`;
    });

    const rows: Record<string, string>[] = await this.bouquetsRepository.query(
      `SELECT ${counts.join(', ')} FROM (${sql} OFFSET 0) AS filtered`,
      parameters,
    );
    return rows[0];
  }

  /**
   * Bouquets par couleur, sans le filtre couleur mais avec tous les autres : la
   * requête des bouquets retenus est englobée, puis jointe aux couleurs actives.
   * Dans l'ordre d'affichage des couleurs ; une couleur sans bouquet est absente.
   */
  private async countColors(
    filters: BouquetFilters,
    cutoffHour: number,
  ): Promise<BouquetFacets['colors']> {
    const inner = this.filteredQuery(filters, cutoffHour, 'colors').select(
      'bouquet.id',
      'bouquet_id',
    );
    const [sql, parameters] = inner.getQueryAndParameters();

    const rows: { id: string; name: string; slug: string; hex: string; count: string }[] =
      await this.bouquetsRepository.query(
        `SELECT c.id, c.name, c.slug, c.hex, COUNT(*) AS count
         FROM (${sql}) AS filtered
         JOIN bouquet_colors bc ON bc.bouquet_id = filtered.bouquet_id
         JOIN colors c ON c.id = bc.color_id
         WHERE c.is_active = true
         GROUP BY c.id, c.name, c.slug, c.hex, c.display_order
         ORDER BY c.display_order ASC, c.name ASC`,
        parameters,
      );

    return rows.map((row) => ({ ...row, count: Number(row.count) }));
  }

  // Remplace les couleurs du bouquet en n'écrivant que la différence
  private async replaceColors(manager: EntityManager, bouquetId: string, current: Color[], next: Color[]): Promise<void> {
    const currentIds = new Set(current.map((color) => color.id));
    const nextIds = new Set(next.map((color) => color.id));

    const toAdd = [...nextIds].filter((id) => !currentIds.has(id));
    const toRemove = [...currentIds].filter((id) => !nextIds.has(id));
    if (toAdd.length === 0 && toRemove.length === 0) return;

    await manager
      .createQueryBuilder()
      .relation(Bouquet, 'colors')
      .of(bouquetId)
      .addAndRemove(toAdd, toRemove);
  }

  /**
   * Couleurs à lier à un bouquet, d'après leurs identifiants. Une couleur inconnue
   * ou désactivée est refusée : elle ne serait plus proposée aux visiteurs.
   */
  private async resolveColors(colorIds: string[]): Promise<Color[]> {
    if (colorIds.length === 0) return [];

    const colors = await this.colorsRepository.find({ where: { id: In(colorIds) } });
    const found = new Map(colors.map((color) => [color.id, color]));

    const missing = colorIds.filter((id) => !found.has(id));
    if (missing.length > 0) {
      throw new NotFoundException(`Couleur introuvable : ${missing.join(', ')}`);
    }

    const inactive = colors.filter((color) => !color.isActive);
    if (inactive.length > 0) {
      throw new BadRequestException(
        `Couleur désactivée : ${inactive.map((color) => color.name).join(', ')}`,
      );
    }

    return colorIds.map((id) => found.get(id)!);
  }

  // Public: Liste bouquets actifs (optionnel: filter par catégorie)
  async findAllPublic(categorySlug?: string): Promise<Bouquet[]> {
    const queryBuilder = this.bouquetsRepository
      .createQueryBuilder('bouquet')
      .leftJoinAndSelect('bouquet.category', 'category')
      .leftJoinAndSelect('bouquet.compositions', 'compositions')
      .leftJoinAndSelect('compositions.product', 'product')
      .where('bouquet.status = :available', {
        available: BouquetStatus.AVAILABLE,
      });

    if (categorySlug) {
      queryBuilder.andWhere('category.slug = :slug', { slug: categorySlug });
    }

    const result = await queryBuilder
      .orderBy('bouquet.is_featured', 'DESC')
      .addOrderBy('bouquet.created_at', 'DESC')
      .getMany();

    await this.applySameDayCutoff(result);
    return result;
  }

  // Public: Bouquets featured
  async findFeatured(): Promise<Bouquet[]> {
    const featuredBouquets = await this.bouquetsRepository.find({
      where: { isFeatured: true, status: BouquetStatus.AVAILABLE },
      relations: ['category', 'compositions', 'compositions.product'],
      order: { createdAt: 'DESC' },
      take: 6, // Max 6 featured
    });

    await this.applySameDayCutoff(featuredBouquets);
    return featuredBouquets;
  }

  // Admin: Recherche bouquets pour autocomplete (avec calculatedPrice)
  async searchAdmin(q: string, page: number, limit: number) {
    // Factories partagées — évite de dupliquer les conditions WHERE
    const buildBase = () =>
      this.bouquetsRepository
        .createQueryBuilder('bouquet')
        .where('bouquet.name ILIKE :q', { q: `%${q}%` })
        .andWhere('bouquet.status = :available', { available: 'available' });

    // Prix calculé inline via sous-requête — supprime les 2 joins profonds
    const [total, raw] = await Promise.all([
      buildBase().getCount(),
      buildBase()
        .select('bouquet.id', 'id')
        .addSelect('bouquet.name', 'name')
        .addSelect('bouquet.images', 'images')
        .addSelect(effectivePriceSql('bouquet'), 'calculatedPrice')
        .orderBy('bouquet.name', 'ASC')
        .addOrderBy('bouquet.id', 'ASC')
        .skip((page - 1) * limit)
        .take(limit)
        .getRawMany<{ id: string; name: string; images: BouquetImages; calculatedPrice: string | null }>(),
    ]);

    const data = raw.map((r) => ({
      id: r.id,
      name: r.name,
      calculatedPrice: Number.parseFloat(r.calculatedPrice ?? '0') || 0,
      thumbnail: r.images?.thumbnail ?? r.images?.main ?? null,
    }));

    const result = {
      data,
      pagination: {
        page,
        limit,
        total,
        hasMore: page * limit < total,
      },
    };

    return result;
  }

  async findOne(id: string): Promise<Bouquet> {
    const bouquet = await this.bouquetsRepository.findOne({
      where: { id },
      relations: ['category', 'compositions', 'compositions.product', 'colors'],
    });

    if (!bouquet) {
      throw new NotFoundException(`Bouquet avec ID ${id} introuvable`);
    }

    await this.applySameDayCutoff([bouquet]);
    return bouquet;
  }

  /** Lecture publique : un bouquet retiré de la vente n'existe plus pour le site. */
  async findPublicOne(id: string): Promise<Bouquet> {
    const bouquet = await this.findOne(id);
    if (bouquet.status === BouquetStatus.RETIRED) {
      throw new NotFoundException(`Bouquet avec ID ${id} introuvable`);
    }
    return bouquet;
  }

  async findBySlug(slug: string): Promise<Bouquet> {
    const bouquet = await this.bouquetsRepository.findOne({
      where: { slug },
      relations: ['category', 'compositions', 'compositions.product', 'colors'],
    });

    if (!bouquet || bouquet.status === BouquetStatus.RETIRED) {
      throw new NotFoundException(`Bouquet avec slug "${slug}" introuvable`);
    }

    await this.applySameDayCutoff([bouquet]);
    return bouquet;
  }

  /**
   * Le prix d'origine n'a de sens qu'au-dessus d'un prix saisi : avec un prix
   * calculé depuis les compositions, l'écart n'aurait pas de base stable.
   */
  private assertPromotion(
    price: number | null | undefined,
    compareAtPrice: number | null | undefined,
  ): void {
    if (compareAtPrice === null || compareAtPrice === undefined) return;

    if (price === null || price === undefined) {
      throw new BadRequestException(
        "Le prix d'origine suppose un prix saisi : renseignez le prix du bouquet",
      );
    }
    if (Number(compareAtPrice) <= Number(price)) {
      throw new BadRequestException(
        "Le prix d'origine doit être strictement supérieur au prix du bouquet",
      );
    }
  }

  async create(createBouquetDto: CreateBouquetDto): Promise<Bouquet> {
    const { categoryId, compositions, colorIds, ...bouquetData } = createBouquetDto;

    this.assertPromotion(bouquetData.price, bouquetData.compareAtPrice);
    const colors = await this.resolveColors(colorIds ?? []);

    // Vérifier que la catégorie existe
    const category = await this.categoriesRepository.findOne({
      where: { id: categoryId },
    });

    if (!category) {
      throw new NotFoundException(
        `Catégorie avec ID ${categoryId} introuvable`,
      );
    }

    if (category.isActive === false) {
      throw new BadRequestException('Choisissez une catégorie active');
    }

    const lines = compositions ?? [];
    const productIds = lines.map(line => line.productId);
    if (new Set(productIds).size !== productIds.length) {
      throw new BadRequestException('Un produit ne peut apparaître qu’une fois dans la composition');
    }

    const id = await this.bouquetsRepository.manager.transaction(async manager => {
      if (productIds.length > 0) {
        const products = await manager.find(Product, {
          where: { id: In(productIds) },
          select: ['id'],
        });
        const found = new Set(products.map(product => product.id));
        const missing = productIds.find(productId => !found.has(productId));
        if (missing) {
          throw new NotFoundException(`Produit avec ID ${missing} introuvable`);
        }
      }

      const slug = await uniqueBouquetSlug(manager, bouquetData.name);
      const bouquet = manager.create(Bouquet, { ...bouquetData, slug, categoryId, colors });
      const saved = await manager.save(bouquet);
      if (lines.length > 0) {
        await manager.insert(BouquetComposition, lines.map(line => ({
          bouquetId: saved.id,
          productId: line.productId,
          quantity: line.quantity,
        })));
        await syncBouquetStock(manager, { bouquetIds: [saved.id] });
      }
      return saved.id;
    });

    return this.findOne(id);
  }

  async update(
    id: string,
    updateBouquetDto: UpdateBouquetDto,
  ): Promise<Bouquet> {
    const existing = await this.findOne(id); // Vérifier existence

    // Contrôlé sur le résultat final : retirer le prix d'un bouquet qui porte
    // un prix d'origine est refusé tout autant que saisir un prix d'origine trop bas.
    this.assertPromotion(
      // `in` ne convient pas : une instance du DTO porte tous ses champs à undefined.
      updateBouquetDto.price !== undefined
        ? updateBouquetDto.price
        : existing.price,
      updateBouquetDto.compareAtPrice !== undefined
        ? updateBouquetDto.compareAtPrice
        : existing.compareAtPrice,
    );

    // Si categoryId change, vérifier qu'elle existe
    if (updateBouquetDto.categoryId && updateBouquetDto.categoryId !== existing.categoryId) {
      const category = await this.categoriesRepository.findOne({
        where: { id: updateBouquetDto.categoryId },
      });

      if (!category) {
        throw new NotFoundException(
          `Catégorie avec ID ${updateBouquetDto.categoryId} introuvable`,
        );
      }
      if (category.isActive === false) {
        throw new BadRequestException('Choisissez une catégorie active');
      }
    }

    // Les couleurs passent par la table de liaison : vérifiées avant toute écriture
    const { colorIds, ...fields } = updateBouquetDto;
    const colors = colorIds === undefined ? undefined : await this.resolveColors(colorIds);

    if (fields.status === BouquetStatus.OUT_OF_STOCK) {
      if (existing.status !== BouquetStatus.OUT_OF_STOCK) {
        throw new BadRequestException(
          'La rupture est calculée d’après le stock. Pour arrêter la vente, retirez le bouquet.',
        );
      }
      delete fields.status;
    }
    if (fields.status === BouquetStatus.RETIRED) fields.isFeatured = false;

    await this.bouquetsRepository.manager.transaction(async (manager) => {
      // Un changement de stock simultané attend la fin, puis rejuge le statut écrit ici
      await manager.query('SELECT 1 FROM bouquets WHERE id = $1 FOR NO KEY UPDATE', [id]);
      // Tout retour en vente passe par le stock
      if (fields.status === BouquetStatus.AVAILABLE && existing.status !== BouquetStatus.AVAILABLE) {
        const status = await this.statusFromStock(manager, id);
        // Un bouquet retiré revient en rupture ; sinon le choix est refusé
        if (status === BouquetStatus.OUT_OF_STOCK && existing.status !== BouquetStatus.RETIRED) {
          throw new BadRequestException(
            'Stock insuffisant : réapprovisionnez les produits de ce bouquet avant de le remettre en vente.',
          );
        }
        fields.status = status;
      }

      // TypeORM refuse un UPDATE sans valeur : rien à écrire si seules les couleurs changent
      if (Object.values(fields).some((value) => value !== undefined)) {
        await manager.update(Bouquet, id, fields);
      }

      if (colors) await this.replaceColors(manager, id, existing.colors ?? [], colors);
    });

    return this.findOne(id);
  }

  async remove(id: string): Promise<{ message: string }> {
    const bouquet = await this.findOne(id);

    await this.bouquetsRepository.update(id, { isFeatured: false, status: BouquetStatus.RETIRED });
    this.logger.log(`Bouquet retiré de la vente: "${bouquet.name}" (ID: ${id})`);

    return {
      message: `Bouquet "${bouquet.name}" retiré de la vente`,
    };
  }

  private async statusFromStock(manager: EntityManager, bouquetId: string): Promise<BouquetStatus> {
    const short = await manager
      .createQueryBuilder(BouquetComposition, 'composition')
      .innerJoin('composition.product', 'product')
      .where('composition.bouquetId = :bouquetId', { bouquetId })
      .andWhere('product.stockQuantity < GREATEST(product.stockAlertThreshold, composition.quantity)')
      .getCount();
    return short > 0 ? BouquetStatus.OUT_OF_STOCK : BouquetStatus.AVAILABLE;
  }

  // Gestion Compositions
  async addComposition(
    bouquetId: string,
    addCompositionDto: AddCompositionDto,
  ): Promise<BouquetComposition> {
    await this.findOne(bouquetId);
    const { productId, quantity } = addCompositionDto;

    const product = await this.productsRepository.findOne({
      where: { id: productId },
    });

    if (!product) {
      throw new NotFoundException(`Produit avec ID ${productId} introuvable`);
    }

    const existing = await this.compositionsRepository.findOne({
      where: { bouquetId, productId },
    });

    if (existing) {
      throw new ConflictException(
        `Le produit "${product.name}" est déjà dans ce bouquet`,
      );
    }

    const composition = this.compositionsRepository.create({
      bouquetId,
      productId,
      quantity,
    });

    const saved = await this.compositionsRepository.manager.transaction(async (manager) => {
      const added = await manager.save(composition);
      await syncBouquetStock(manager, { bouquetIds: [bouquetId] });
      return added;
    });

    return saved;
  }

  async removeComposition(
    bouquetId: string,
    productId: string,
  ): Promise<{ message: string }> {
    await this.findOne(bouquetId);

    const composition = await this.compositionsRepository.findOne({
      where: { bouquetId, productId },
      relations: ['product'],
    });

    if (!composition) {
      throw new NotFoundException(
        `Composition introuvable pour ce bouquet et produit`,
      );
    }

    await this.compositionsRepository.manager.transaction(async (manager) => {
      await manager.remove(composition);
      await syncBouquetStock(manager, { bouquetIds: [bouquetId] });
    });

    return {
      message: `Produit "${composition.product.name}" retiré du bouquet`,
    };
  }

  // Helper: Vérifier disponibilité (tous les produits en stock ?)
  async checkAvailability(bouquetId: string): Promise<boolean> {
    const bouquet = await this.findPublicOne(bouquetId);

    if (!bouquet.compositions || bouquet.compositions.length === 0) {
      return false;
    }

    for (const comp of bouquet.compositions) {
      if (!comp.product.isAvailable) {
        return false;
      }
      if (comp.product.stockQuantity < comp.quantity) {
        return false;
      }
    }

    return true;
  }

  // Helper: Calculer prix total
  async calculatePrice(bouquetId: string): Promise<number> {
    const bouquet = await this.findPublicOne(bouquetId);
    return bouquet.calculated_price;
  }
}
