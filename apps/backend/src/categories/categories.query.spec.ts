import { DataSource, SelectQueryBuilder } from 'typeorm';

import { CategoriesService } from './categories.service';
import { Category } from './entities/category.entity';
import { Bouquet } from '../bouquets/entities/bouquet.entity';
import { BouquetComposition } from '../bouquets/entities/bouquet-composition.entity';
import { Product } from '../products/entities/product.entity';

// Ces tests vérifient le SQL réellement généré par TypeORM, sans base :
// les métadonnées sont construites, la requête est interceptée avant exécution.

// Le prix effectif tel qu'il apparaît dans le SQL, espaces normalisés
const EFFECTIVE_PRICE =
  'COALESCE("bouquet"."price", ( SELECT SUM(p.price * bc.quantity) FROM bouquet_compositions bc JOIN products p ON p.id = bc.product_id WHERE bc.bouquet_id = bouquet.id ), 0)';

describe('CategoriesService — SQL des listes de catégories', () => {
  let service: CategoriesService;
  let captured: { sql: string; parameters: unknown[] };
  let rows: { entities: Category[]; raw: Record<string, string | null>[] };

  beforeAll(async () => {
    const dataSource = new DataSource({
      type: 'postgres',
      entities: [Bouquet, BouquetComposition, Category, Product],
    });
    // buildMetadatas est protégé : il suffit ici, aucune connexion n'est ouverte
    await (dataSource as unknown as { buildMetadatas(): Promise<void> }).buildMetadatas();

    service = new CategoriesService(
      dataSource.getRepository(Category),
      dataSource.getRepository(Bouquet),
    );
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
    it('ne compte que les bouquets disponibles de la catégorie', async () => {
      await service.findAllPublic();

      expect(captured.sql).toContain(
        '(SELECT COUNT("bouquet"."id") AS "cnt" FROM "bouquets" "bouquet" WHERE "bouquet"."category_id" = "category"."id" AND "bouquet"."status" = $1) AS "bouquetCount"',
      );
      expect(captured.parameters).toEqual(['available', true]);
    });

    it('prend le plus petit prix effectif non nul des bouquets disponibles', async () => {
      await service.findAllPublic();

      expect(captured.sql).toContain(
        `(SELECT MIN(NULLIF(${EFFECTIVE_PRICE}, 0)) AS "min" FROM "bouquets" "bouquet" WHERE "bouquet"."category_id" = "category"."id" AND "bouquet"."status" = $1) AS "minPrice"`,
      );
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
        '(SELECT COUNT("bouquet"."id") AS "cnt" FROM "bouquets" "bouquet" WHERE "bouquet"."category_id" = "category"."id") AS "bouquetCount"',
      );
      expect(captured.parameters).toEqual([]);
    });
  });
});
