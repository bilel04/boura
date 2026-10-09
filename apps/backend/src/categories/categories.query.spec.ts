import { DataSource, SelectQueryBuilder } from 'typeorm';

import { CategoriesService } from './categories.service';
import { Category } from './entities/category.entity';
import { Bouquet } from '../bouquets/entities/bouquet.entity';
import { BouquetComposition } from '../bouquets/entities/bouquet-composition.entity';
import { Product } from '../products/entities/product.entity';
import { Color } from '../colors/entities/color.entity';
import { effectivePriceSql } from '../bouquets/effective-price';

// Ces tests vérifient le SQL réellement généré par TypeORM, sans base :
// les métadonnées sont construites, la requête est interceptée avant exécution.

describe('CategoriesService — SQL des listes de catégories', () => {
  let service: CategoriesService;
  let captured: { sql: string; parameters: unknown[] };
  let rows: { entities: Category[]; raw: Record<string, string | null>[] };
  // Le prix effectif tel que TypeORM le rend, espaces normalisés : le test ne
  // dépend ni de la mise en forme du helper ni de la façon dont TypeORM le cite.
  let effectivePrice: string;

  beforeAll(async () => {
    const dataSource = new DataSource({
      type: 'postgres',
      entities: [Bouquet, BouquetComposition, Category, Product, Color],
    });
    // buildMetadatas est protégé : il suffit ici, aucune connexion n'est ouverte
    await (dataSource as unknown as { buildMetadatas(): Promise<void> }).buildMetadatas();

    service = new CategoriesService(
      dataSource.getRepository(Category),
      dataSource.getRepository(Bouquet),
    );

    effectivePrice = dataSource
      .createQueryBuilder()
      .select(effectivePriceSql('bouquet'), 'price')
      .from(Bouquet, 'bouquet')
      .getQuery()
      .replace(/\s+/g, ' ')
      .replace(/^SELECT (.*) AS "price" FROM .*$/, '$1');
  });

  beforeEach(() => {
    rows = { entities: [], raw: [] };

    jest
      .spyOn(SelectQueryBuilder.prototype, 'getRawAndEntities')
      .mockImplementation(function (this: SelectQueryBuilder<Category>) {
        const [sql, parameters] = this.getQueryAndParameters();
        captured = { sql: sql.replace(/\s+/g, ' '), parameters };
        return Promise.resolve(rows);
      });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('findAllPublic', () => {
    it('agrège les bouquets disponibles en une passe, groupée par catégorie', async () => {
      await service.findAllPublic();

      expect(captured.sql).toContain(
        `LEFT JOIN (SELECT "bouquet"."category_id" AS "category_id", COUNT(*) AS "bouquet_count", MIN(NULLIF(${effectivePrice}, 0)) AS "min_price" FROM "bouquets" "bouquet" WHERE "bouquet"."status" = $1 GROUP BY "bouquet"."category_id") "stats" ON stats.category_id = "category"."id"`,
      );
      expect(captured.parameters).toEqual(['available', true]);
    });

    it('expose le compteur et le plus petit prix effectif connu', async () => {
      await service.findAllPublic();

      expect(captured.sql).toContain('COALESCE(stats.bouquet_count, 0) AS "bouquetCount"');
      expect(captured.sql).toContain('stats.min_price AS "minPrice"');
    });

    it('ne renvoie que les catégories actives, dans leur ordre d’affichage', async () => {
      await service.findAllPublic();

      expect(captured.sql).toContain('WHERE "category"."is_active" = $2');
      expect(captured.sql).toContain(
        'ORDER BY "category"."display_order" ASC, "category"."name" ASC',
      );
    });

    it('expose bouquetCount et minPrice en nombres', async () => {
      rows = {
        entities: [
          Object.assign(new Category(), { id: 'c1', name: 'Mariage' }),
          Object.assign(new Category(), { id: 'c2', name: 'Deuil' }),
        ],
        raw: [
          { bouquetCount: '24', minPrice: '59.00' },
          { bouquetCount: '0', minPrice: null },
        ],
      };

      const result = await service.findAllPublic();

      expect(result).toEqual([
        expect.objectContaining({ id: 'c1', bouquetCount: 24, minPrice: 59 }),
        expect.objectContaining({ id: 'c2', bouquetCount: 0, minPrice: null }),
      ]);
    });
  });

  describe('findAll (admin)', () => {
    it('compte tous les bouquets liés, quel que soit leur statut', async () => {
      await service.findAll();

      expect(captured.sql).toContain(
        'FROM "bouquets" "bouquet" GROUP BY "bouquet"."category_id") "stats"',
      );
      expect(captured.sql).toContain('COALESCE(stats.bouquet_count, 0) AS "bouquetCount"');
      expect(captured.sql).not.toContain('"minPrice"');
      expect(captured.parameters).toEqual([]);
    });

    it('expose bouquetCount en nombre, sans minPrice', async () => {
      rows = {
        entities: [Object.assign(new Category(), { id: 'c1', name: 'Mariage' })],
        raw: [{ bouquetCount: '3' }],
      };

      const [category] = await service.findAll();

      expect(category).toEqual(expect.objectContaining({ id: 'c1', bouquetCount: 3 }));
      expect(category).not.toHaveProperty('minPrice');
    });
  });
});
