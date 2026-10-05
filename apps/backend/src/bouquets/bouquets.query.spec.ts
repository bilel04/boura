import { DataSource, SelectQueryBuilder } from 'typeorm';

import { BouquetsService } from './bouquets.service';
import { Bouquet } from './entities/bouquet.entity';
import { BouquetComposition } from './entities/bouquet-composition.entity';
import { Product } from '../products/entities/product.entity';
import { Category } from '../categories/entities/category.entity';

// Ces tests vérifient le SQL réellement généré par TypeORM, sans base :
// les métadonnées sont construites, la requête est interceptée avant exécution.

describe('BouquetsService — SQL de findAllPaginated', () => {
  let service: BouquetsService;
  const page = { page: 1, limit: 12 };
  let captured: { sql: string; parameters: unknown[] };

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
  });

  beforeEach(() => {
    jest
      .spyOn(SelectQueryBuilder.prototype, 'getManyAndCount')
      .mockImplementation(function (this: SelectQueryBuilder<Bouquet>) {
        const [sql, parameters] = this.getQueryAndParameters();
        captured = { sql, parameters };
        return Promise.resolve([[], 0]);
      });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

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
