import { DataSource, SelectQueryBuilder } from 'typeorm';

import { BouquetsService } from './bouquets.service';
import { Bouquet } from './entities/bouquet.entity';
import { BouquetComposition } from './entities/bouquet-composition.entity';
import { Product } from '../products/entities/product.entity';
import { Category } from '../categories/entities/category.entity';
import { effectivePriceSql } from './effective-price';

// Ces tests vérifient le SQL réellement généré par TypeORM, sans base :
// les métadonnées sont construites, la requête est interceptée avant exécution.

describe('BouquetsService — SQL de findAllPaginated', () => {
  let service: BouquetsService;
  const page = { page: 1, limit: 12 };
  let captured: { sql: string; parameters: unknown[] };
  let rows: { entities: Bouquet[]; raw: Record<string, string | null>[] };
  // Le prix effectif tel que TypeORM le rend, espaces normalisés : le test ne
  // dépend ni de la mise en forme du helper ni de la façon dont TypeORM le cite.
  let EFFECTIVE_PRICE: string;

  beforeAll(async () => {
    const dataSource = new DataSource({
      type: 'postgres',
      entities: [Bouquet, BouquetComposition, Category, Product],
    });
    // buildMetadatas est protégé : il suffit ici, aucune connexion n'est ouverte
    await (dataSource as unknown as { buildMetadatas(): Promise<void> }).buildMetadatas();

    service = new BouquetsService(
      dataSource.getRepository(Bouquet),
      dataSource.getRepository(BouquetComposition),
      dataSource.getRepository(Product),
      dataSource.getRepository(Category),
    );

    EFFECTIVE_PRICE = dataSource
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
      .mockImplementation(function (this: SelectQueryBuilder<Bouquet>) {
        const [sql, parameters] = this.getQueryAndParameters();
        captured = { sql: sql.replace(/\s+/g, ' '), parameters };
        return Promise.resolve(rows);
      });
    jest.spyOn(SelectQueryBuilder.prototype, 'getCount').mockResolvedValue(rows.entities.length);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('catégories', () => {
    it('filtre une catégorie sur la colonne category_id', async () => {
      await service.findAllPaginated({ ...page, categories: ['cat-1'] });

      expect(captured.sql).toContain('"bouquet"."category_id" IN ($2)');
      expect(captured.parameters).toEqual(['available', 'cat-1']);
    });

    it('filtre plusieurs catégories avec un seul IN', async () => {
      await service.findAllPaginated({ ...page, categories: ['cat-1', 'cat-2', 'cat-3'] });

      expect(captured.sql).toContain('"bouquet"."category_id" IN ($2, $3, $4)');
      expect(captured.parameters).toEqual(['available', 'cat-1', 'cat-2', 'cat-3']);
    });

    it("n'ajoute aucun filtre catégorie quand la liste est vide ou absente", async () => {
      await service.findAllPaginated({ ...page, categories: [] });
      expect(captured.sql).not.toContain('category_id" IN');

      await service.findAllPaginated(page);
      expect(captured.sql).not.toContain('category_id" IN');
    });

    it('ne renvoie que les bouquets disponibles', async () => {
      await service.findAllPaginated(page);

      expect(captured.sql).toContain('"bouquet"."status" = $1');
      expect(captured.parameters).toEqual(['available']);
    });
  });

  describe('prix effectif', () => {
    it('sélectionne le prix effectif pour chaque bouquet', async () => {
      await service.findAllPaginated(page);

      expect(captured.sql).toContain(`${EFFECTIVE_PRICE} AS "effective_price"`);
    });

    it('filtre minPrice et maxPrice sur le prix effectif, pas sur la colonne price', async () => {
      await service.findAllPaginated({ ...page, minPrice: 60, maxPrice: 100 });

      expect(captured.sql).toContain(`AND ${EFFECTIVE_PRICE} >= $2 AND ${EFFECTIVE_PRICE} <= $3`);
      expect(captured.parameters).toEqual(['available', 60, 100]);
    });

    it('combine plusieurs tranches en OU', async () => {
      await service.findAllPaginated({
        ...page,
        priceRanges: [{ max: 60 }, { min: 100 }],
      });

      expect(captured.sql).toContain(
        `AND ((${EFFECTIVE_PRICE} <= $2) OR (${EFFECTIVE_PRICE} >= $3))`,
      );
      expect(captured.parameters).toEqual(['available', 60, 100]);
    });

    it('borne une tranche fermée des deux côtés', async () => {
      await service.findAllPaginated({ ...page, priceRanges: [{ min: 60, max: 100 }] });

      expect(captured.sql).toContain(
        `AND ((${EFFECTIVE_PRICE} >= $2 AND ${EFFECTIVE_PRICE} <= $3))`,
      );
    });

    it('applique minPrice/maxPrice ET les tranches', async () => {
      await service.findAllPaginated({
        ...page,
        minPrice: 10,
        priceRanges: [{ max: 60 }],
      });

      expect(captured.sql).toContain(`AND ${EFFECTIVE_PRICE} >= $2 AND ((${EFFECTIVE_PRICE} <= $3))`);
    });

    it('trie par prix effectif, les prix inconnus en dernier', async () => {
      await service.findAllPaginated({ ...page, sortBy: 'price_asc' });
      expect(captured.sql).toContain('ORDER BY effective_price ASC NULLS LAST, "bouquet"."id" ASC');

      await service.findAllPaginated({ ...page, sortBy: 'price_desc' });
      expect(captured.sql).toContain('ORDER BY effective_price DESC NULLS LAST, "bouquet"."id" ASC');
    });

    it('expose le prix effectif calculé en SQL sur chaque bouquet', async () => {
      const manual = Object.assign(new Bouquet(), { id: 'b1', price: '45.00' });
      const computed = Object.assign(new Bouquet(), { id: 'b2', price: null });
      rows = {
        entities: [manual, computed],
        raw: [{ effective_price: '45.00' }, { effective_price: '80.00' }],
      };

      const result = await service.findAllPaginated(page);

      expect(result.data.map((b) => b.effectivePrice)).toEqual([45, 80]);
    });

    it("laisse effectivePrice absent quand aucun prix n'est connu", async () => {
      rows = {
        entities: [Object.assign(new Bouquet(), { id: 'b1', price: null })],
        raw: [{ effective_price: null }],
      };

      const result = await service.findAllPaginated(page);

      expect(result.data[0].effectivePrice).toBeUndefined();
    });
  });
});
