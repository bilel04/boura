import { DataSource, Repository, SelectQueryBuilder } from 'typeorm';

import { BouquetsService } from './bouquets.service';
import { Bouquet } from './entities/bouquet.entity';
import { BouquetComposition } from './entities/bouquet-composition.entity';
import { Product } from '../products/entities/product.entity';
import { Category } from '../categories/entities/category.entity';
import { Color } from '../colors/entities/color.entity';
import { SettingsService } from "../settings/settings.service";
import { Setting } from "../settings/entities/setting.entity";
import { effectivePriceSql } from './effective-price';
import { DEFAULT_SAME_DAY_CUTOFF_HOUR } from './same-day';
import {
  DEFAULT_POPULARITY_MIN_ORDERS as POPULARITY_MIN_ORDERS,
  DEFAULT_POPULARITY_WINDOW_DAYS as POPULARITY_WINDOW_DAYS,
} from './popularity';

// Ces tests vérifient le SQL réellement généré par TypeORM, sans base :
// les métadonnées sont construites, la requête est interceptée avant exécution.

describe('BouquetsService — SQL de findAllPaginated', () => {
  let service: BouquetsService;
  let newService: () => void;
  let settings: SettingsService;
  // Lignes de la table des réglages renvoyées au service
  let storedSettings: Setting[];
  let findSettings: jest.Mock;
  const page = { page: 1, limit: 12 };
  let captured: { sql: string; parameters: unknown[] };
  let rows: { entities: Bouquet[]; raw: Record<string, string | null>[] };
  // Le prix effectif tel que TypeORM le rend, espaces normalisés : le test ne
  // dépend ni de la mise en forme du helper ni de la façon dont TypeORM le cite.
  let EFFECTIVE_PRICE: string;
  let BUDGET_PRICE: string;

  beforeAll(async () => {
    const dataSource = new DataSource({
      type: 'postgres',
      entities: [Bouquet, BouquetComposition, Category, Product, Color],
    });
    // buildMetadatas est protégé : il suffit ici, aucune connexion n'est ouverte
    await (dataSource as unknown as { buildMetadatas(): Promise<void> }).buildMetadatas();

    newService = () => {
      findSettings = jest.fn().mockImplementation(() => Promise.resolve(storedSettings));
      settings = new SettingsService({
        find: findSettings,
      } as unknown as Repository<Setting>);
      service = new BouquetsService(
        dataSource.getRepository(Bouquet),
        dataSource.getRepository(BouquetComposition),
        dataSource.getRepository(Product),
        dataSource.getRepository(Category),
        settings,
        dataSource.getRepository(Color),
      );
    };

    EFFECTIVE_PRICE = dataSource
      .createQueryBuilder()
      .select(effectivePriceSql('bouquet'), 'price')
      .from(Bouquet, 'bouquet')
      .getQuery()
      .replace(/\s+/g, ' ')
      .replace(/^SELECT (.*) AS "price" FROM .*$/, '$1');
    // Dans un filtre de budget, 0 vaut « Prix sur demande » : un prix inconnu
    BUDGET_PRICE = `NULLIF(${EFFECTIVE_PRICE}, 0)`;
  });

  // Commandes comptées renvoyées par la requête du seuil de popularité
  let countedOrders: number;
  let thresholdQuery: { sql: string; parameters: unknown[] };
  // Requête des facettes de couleur (SQL brut englobant) et les lignes qu'elle renvoie
  let colorsQuery: { sql: string; parameters: unknown[] };
  let colorRows: { id: string; name: string; slug: string; hex: string; count: string }[];
  let bandQuery: { sql: string; parameters: unknown[] };
  let bandRow: Record<string, string> | undefined;

  beforeEach(() => {
    newService();
    rows = { entities: [], raw: [] };
    storedSettings = [];
    countedOrders = 0;
    colorRows = [];

    jest
      .spyOn(Repository.prototype, 'query')
      .mockImplementation((sql: string, parameters: unknown[] = []) => {
        const query = { sql: sql.replace(/\s+/g, ' '), parameters };
        if (query.sql.includes('AS band0')) {
          bandQuery = query;
          return Promise.resolve(bandRow ? [bandRow] : []);
        }
        if (query.sql.includes('JOIN bouquet_colors')) {
          colorsQuery = query;
          return Promise.resolve(colorRows);
        }
        thresholdQuery = query;
        return Promise.resolve([{ count: String(countedOrders) }]);
      });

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

      expect(captured.sql).toContain(`(SELECT ${BUDGET_PRICE} AS value OFFSET 0) AS effective WHERE effective.value >= $2 AND effective.value <= $3`);
      expect(captured.parameters).toEqual(['available', 60, 100]);
    });

    it('combine plusieurs tranches en OU', async () => {
      await service.findAllPaginated({
        ...page,
        priceRanges: [{ max: 60 }, { min: 100 }],
      });

      expect(captured.sql).toContain(
        `(SELECT ${BUDGET_PRICE} AS value OFFSET 0) AS effective WHERE ((effective.value <= $2) OR (effective.value >= $3))`,
      );
      expect(captured.parameters).toEqual(['available', 60, 100]);
    });

    it('borne une tranche fermée des deux côtés', async () => {
      await service.findAllPaginated({ ...page, priceRanges: [{ min: 60, max: 100 }] });

      expect(captured.sql).toContain(
        `(SELECT ${BUDGET_PRICE} AS value OFFSET 0) AS effective WHERE ((effective.value >= $2 AND effective.value <= $3))`,
      );
    });

    it('applique minPrice/maxPrice ET les tranches', async () => {
      await service.findAllPaginated({
        ...page,
        minPrice: 10,
        priceRanges: [{ max: 60 }],
      });

      expect(captured.sql).toContain(`(SELECT ${BUDGET_PRICE} AS value OFFSET 0) AS effective WHERE effective.value >= $2 AND ((effective.value <= $3))`);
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

  describe('couleurs', () => {
    it("n'ajoute aucun filtre sans couleur, ou avec une liste vide", async () => {
      await service.findAllPaginated(page);
      expect(captured.sql).not.toContain('"colors" &&');

      await service.findAllPaginated({ ...page, colors: [] });
      expect(captured.sql).not.toContain('"colors" &&');
    });

    it('garde les bouquets qui portent au moins une des couleurs, par slug', async () => {
      await service.findAllPaginated({ ...page, colors: ['rose', 'blanc'] });

      expect(captured.sql).toContain('EXISTS ( SELECT 1 FROM bouquet_colors bc JOIN colors c ON c.id = bc.color_id');
      expect(captured.sql).toContain('bc.bouquet_id = "bouquet"."id" AND c.slug IN ($2, $3) )');
      expect(captured.parameters).toEqual(['available', 'rose', 'blanc']);
    });

    it('se combine avec les autres filtres', async () => {
      await service.findAllPaginated({ ...page, categories: ['cat-1'], colors: ['rouge'] });

      expect(captured.sql).toContain('"bouquet"."category_id" IN ($2)');
      expect(captured.sql).toContain('c.slug IN ($3)');
      expect(captured.parameters).toEqual(['available', 'cat-1', 'rouge']);
    });
  });

  describe("livrable aujourd'hui", () => {
    afterEach(() => {
      jest.useRealTimers();
      delete process.env.SAME_DAY_CUTOFF_HOUR;
    });

    // 10:00 à Tunis (UTC+1, sans heure d'été) = 09:00 UTC
    const at = (utcHour: number) => jest.useFakeTimers({ now: new Date(`2026-10-06T${String(utcHour).padStart(2, '0')}:00:00Z`), doNotFake: ['nextTick'] });

    it("n'ajoute aucun filtre sans deliverableToday", async () => {
      await service.findAllPaginated(page);
      expect(captured.sql).not.toContain('"same_day_delivery" = true');
    });

    it("ne garde que les bouquets à interrupteur actif, avant l'heure limite", async () => {
      at(9);
      await service.findAllPaginated({ ...page, deliverableToday: true });

      expect(captured.sql).toContain('"bouquet"."same_day_delivery" = true');
      expect(captured.sql).toContain('"bouquet"."status" = $1');
      expect(captured.sql).not.toContain('1 = 0');
    });

    it("ne renvoie rien après l'heure limite, sans action manuelle", async () => {
      at(13); // 14:00 à Tunis, heure limite par défaut : dépassée
      await service.findAllPaginated({ ...page, deliverableToday: true });

      expect(captured.sql).toContain('1 = 0');
    });

    it("lit l'heure de Tunis, pas celle du serveur", async () => {
      at(12); // 13:00 à Tunis, 12:00 UTC
      await service.findAllPaginated({ ...page, deliverableToday: true });
      expect(captured.sql).not.toContain('1 = 0');

      at(23); // minuit passé à Tunis : 00:00 < 14
      await service.findAllPaginated({ ...page, deliverableToday: true });
      expect(captured.sql).not.toContain('1 = 0');
    });

    it("applique l'heure limite enregistrée dans l'admin, avant la variable d'environnement", async () => {
      process.env.SAME_DAY_CUTOFF_HOUR = '20';
      storedSettings = [{ key: 'sameDayCutoffHour', value: '10' } as Setting];

      at(9); // 10:00 à Tunis : l'heure limite enregistrée (10) est atteinte
      await service.findAllPaginated({ ...page, deliverableToday: true });
      expect(captured.sql).toContain('1 = 0');

      at(8); // 09:00 à Tunis
      await service.findAllPaginated({ ...page, deliverableToday: true });
      expect(captured.sql).not.toContain('1 = 0');
    });

    it("renseigne l'heure limite enregistrée sur les bouquets renvoyés", async () => {
      storedSettings = [{ key: 'sameDayCutoffHour', value: '11' } as Setting];
      rows.entities = [Object.assign(new Bouquet(), { id: 'b1' })];
      rows.raw = [{}];

      const { data } = await service.findAllPaginated(page);

      expect(data[0].sameDayCutoffHour).toBe(11);
    });

    it("règle l'heure limite par SAME_DAY_CUTOFF_HOUR, ignore une valeur invalide", async () => {
      await expect(settings.get('sameDayCutoffHour')).resolves.toBe(DEFAULT_SAME_DAY_CUTOFF_HOUR);

      process.env.SAME_DAY_CUTOFF_HOUR = '11';
      await expect(settings.get('sameDayCutoffHour')).resolves.toBe(11);
      process.env.SAME_DAY_CUTOFF_HOUR = '0';
      await expect(settings.get('sameDayCutoffHour')).resolves.toBe(0);

      for (const invalid of ['24', '-1', '9.5', 'abc', '']) {
        process.env.SAME_DAY_CUTOFF_HOUR = invalid;
        await expect(settings.get('sameDayCutoffHour')).resolves.toBe(DEFAULT_SAME_DAY_CUTOFF_HOUR);
      }
    });
  });

  describe('popularité', () => {
    it('trie par nombre de commandes comptées, puis du plus récent au plus ancien', async () => {
      countedOrders = POPULARITY_MIN_ORDERS;

      await service.findAllPaginated({ ...page, sortBy: 'popular' });

      expect(captured.sql).toContain('AS "popularity"');
      expect(captured.sql).toContain(
        'ORDER BY popularity DESC, "bouquet"."created_at" DESC, "bouquet"."id" ASC',
      );
    });

    it('ne compte que les commandes confirmées, en préparation, prêtes ou livrées, des 90 derniers jours', async () => {
      countedOrders = POPULARITY_MIN_ORDERS;

      await service.findAllPaginated({ ...page, sortBy: 'popular' });

      expect(captured.sql).toContain("o.status IN ('CONFIRMED', 'PREPARING', 'READY', 'DELIVERED')");
      expect(captured.sql).not.toContain("'DRAFT'");
      expect(captured.sql).not.toContain("'CANCELLED'");
      expect(captured.sql).toContain('WHERE oi.bouquet_id = bouquet.id::text');

      const since = captured.parameters.find((value) => value instanceof Date) as Date;
      const days = (Date.now() - since.getTime()) / (24 * 60 * 60 * 1000);
      expect(days).toBeCloseTo(POPULARITY_WINDOW_DAYS, 1);
    });

    it('se comporte comme newest sous le seuil de commandes', async () => {
      countedOrders = POPULARITY_MIN_ORDERS - 1;

      await service.findAllPaginated({ ...page, sortBy: 'popular' });

      expect(captured.sql).toContain('ORDER BY "bouquet"."created_at" DESC');
      expect(captured.sql).not.toContain('popularity');
    });

    it('active le tri exactement au seuil', async () => {
      countedOrders = POPULARITY_MIN_ORDERS;
      await expect(service.isPopularityEnabled()).resolves.toBe(true);

      countedOrders = POPULARITY_MIN_ORDERS - 1;
      await expect(service.isPopularityEnabled()).resolves.toBe(false);
    });

    it('findAllPaginated lit les réglages une seule fois, tri populaire compris', async () => {
      countedOrders = POPULARITY_MIN_ORDERS;
      findSettings.mockClear();

      await service.findAllPaginated({ ...page, sortBy: 'popular' });

      expect(findSettings).toHaveBeenCalledTimes(1);
    });

    it('getFacets lit les réglages une seule fois', async () => {
      jest.spyOn(SelectQueryBuilder.prototype, 'getRawMany').mockResolvedValue([]);
      findSettings.mockClear();

      await service.getFacets({});

      expect(findSettings).toHaveBeenCalledTimes(1);
    });

    it('isPopularityEnabled sans argument lit les réglages lui-même', async () => {
      findSettings.mockClear();

      await service.isPopularityEnabled();

      expect(findSettings).toHaveBeenCalledTimes(1);
    });

    it('compte les commandes distinctes liées à un bouquet, sans les lignes sans bouquet', async () => {
      await service.isPopularityEnabled();

      expect(thresholdQuery.sql).toContain('COUNT(DISTINCT o.id)');
      expect(thresholdQuery.sql).toContain('oi.bouquet_id IS NOT NULL');
      expect(thresholdQuery.parameters).toHaveLength(1);
    });

    describe('réglages par variables d\'environnement', () => {
      const saved = {
        min: process.env.POPULARITY_MIN_ORDERS,
        days: process.env.POPULARITY_WINDOW_DAYS,
      };

      afterEach(() => {
        for (const [name, value] of [
          ['POPULARITY_MIN_ORDERS', saved.min],
          ['POPULARITY_WINDOW_DAYS', saved.days],
        ] as const) {
          if (value === undefined) delete process.env[name];
          else process.env[name] = value;
        }
      });

      it('garde les valeurs par défaut sans variable, ou avec une valeur invalide', async () => {
        delete process.env.POPULARITY_MIN_ORDERS;
        delete process.env.POPULARITY_WINDOW_DAYS;
        await expect(settings.get("popularityMinOrders")).resolves.toBe(20);
        await expect(settings.get("popularityWindowDays")).resolves.toBe(90);

        for (const invalid of ['', 'abc', '-3', '2.5']) {
          process.env.POPULARITY_MIN_ORDERS = invalid;
          process.env.POPULARITY_WINDOW_DAYS = invalid;
          await expect(settings.get("popularityMinOrders")).resolves.toBe(20);
          await expect(settings.get("popularityWindowDays")).resolves.toBe(90);
        }
      });

      it('applique le seuil et la fenêtre configurés', async () => {
        process.env.POPULARITY_MIN_ORDERS = '5';
        process.env.POPULARITY_WINDOW_DAYS = '30';

        countedOrders = 5;
        await expect(service.isPopularityEnabled()).resolves.toBe(true);
        countedOrders = 4;
        await expect(service.isPopularityEnabled()).resolves.toBe(false);

        const since = thresholdQuery.parameters[0] as Date;
        expect((Date.now() - since.getTime()) / (24 * 60 * 60 * 1000)).toBeCloseTo(30, 1);
      });

      it('propose toujours le tri avec un seuil à 0, et ignore une fenêtre à 0 jour', async () => {
        process.env.POPULARITY_MIN_ORDERS = '0';
        process.env.POPULARITY_WINDOW_DAYS = '0';

        countedOrders = 0;
        await expect(service.isPopularityEnabled()).resolves.toBe(true);
        await expect(settings.get("popularityWindowDays")).resolves.toBe(90);
      });
    });

    it("n'interroge pas les commandes pour les autres tris", async () => {
      await service.findAllPaginated({ ...page, sortBy: 'newest' });
      await service.findAllPaginated({ ...page, sortBy: 'price_asc' });

      expect(Repository.prototype.query).not.toHaveBeenCalled();
    });
  });

  describe('facettes', () => {
    let categoryQuery: { sql: string; parameters: unknown[] };
    let categoryRows: Record<string, string>[];
    let deliverableQuery: { sql: string; parameters: unknown[] };

    beforeEach(() => {
      categoryRows = [];
      bandRow = undefined;

      jest
        .spyOn(SelectQueryBuilder.prototype, 'getRawMany')
        .mockImplementation(function (this: SelectQueryBuilder<Bouquet>) {
          const [sql, parameters] = this.getQueryAndParameters();
          categoryQuery = { sql: sql.replace(/\s+/g, ' '), parameters };
          return Promise.resolve(categoryRows);
        });
    });

    it('groupe les bouquets disponibles par catégorie', async () => {
      await service.getFacets({});

      expect(categoryQuery.sql).toContain('COUNT(*) AS "count"');
      expect(categoryQuery.sql).toContain('"bouquet"."status" = $1');
      expect(categoryQuery.sql).toContain('GROUP BY "bouquet"."category_id"');
    });

    it('compte les catégories sans leur propre filtre, mais avec les autres', async () => {
      await service.getFacets({
        categories: ['cat-1'],
        search: 'rose',
        priceRanges: [{ max: 60 }],
      });

      expect(categoryQuery.sql).not.toContain('"category_id" IN');
      expect(categoryQuery.sql).toContain('ILIKE');
      expect(categoryQuery.sql).toContain(`(SELECT ${BUDGET_PRICE} AS value OFFSET 0) AS effective WHERE ((effective.value <= $3))`);
      expect(categoryQuery.parameters).toEqual(['available', '%rose%', 60]);
    });

    it('compte les tranches sans filtre de prix, mais avec les autres', async () => {
      await service.getFacets({
        categories: ['cat-1'],
        search: 'rose',
        minPrice: 10,
        maxPrice: 200,
        priceRanges: [{ max: 60 }],
      });

      expect(bandQuery.sql).toContain('"bouquet"."category_id" IN (');
      expect(bandQuery.sql).toContain('ILIKE');
      // Aucune borne du filtre : celles des trois tranches sont écrites dans la requête
      expect(bandQuery.parameters).toEqual(['available', '%rose%', 'cat-1']);
      expect(bandQuery.sql).not.toContain('effective.value');
    });

    it('compte chaque tranche avec un COUNT FILTER, en calculant le prix une seule fois', async () => {
      await service.getFacets({});

      expect(bandQuery.sql.match(/COUNT\(\*\) FILTER \(WHERE /g)).toHaveLength(3);
      expect(bandQuery.sql).toContain('(WHERE filtered.value >= 0 AND filtered.value <= 59.99) AS band0');
      expect(bandQuery.sql).toContain('(WHERE filtered.value >= 100) AS band2');
      expect(bandQuery.sql.split(EFFECTIVE_PRICE)).toHaveLength(2);
    });

    it('renvoie des compteurs numériques et 0 pour une tranche sans ligne', async () => {
      categoryRows = [
        { id: 'cat-1', count: '12' },
        { id: 'cat-2', count: '3' },
      ];
      bandRow = { band0: '5', band1: '8' };

      const facets = await service.getFacets({});

      expect(facets.categories).toEqual([
        { id: 'cat-1', count: 12 },
        { id: 'cat-2', count: 3 },
      ]);
      expect(facets.priceRanges).toEqual([
        { range: '0-59.99', label: 'Moins de 60 DT', count: 5 },
        { range: '60-99.99', label: '60 – 100 DT', count: 8 },
        { range: '100-', label: 'Plus de 100 DT', count: 0 },
      ]);
    });

    it("compte les bouquets livrables aujourd'hui avec les autres filtres, sans le sien", async () => {
      jest.useFakeTimers({ now: new Date('2026-10-06T09:00:00Z'), doNotFake: ['nextTick'] });
      const countSpy = jest.spyOn(SelectQueryBuilder.prototype, 'getCount').mockImplementation(function (this: SelectQueryBuilder<Bouquet>) {
        const [sql, parameters] = this.getQueryAndParameters();
        deliverableQuery = { sql: sql.replace(/\s+/g, ' '), parameters };
        return Promise.resolve(6);
      });

      const facets = await service.getFacets({ categories: ['c1'], deliverableToday: true });
      jest.useRealTimers();

      expect(countSpy).toHaveBeenCalled();
      expect(facets.deliverableToday).toBe(6);
      expect(deliverableQuery.sql).toContain('"bouquet"."same_day_delivery" = true');
      expect(deliverableQuery.sql).toContain('"bouquet"."category_id" IN ($2)');
      // Une seule fois : le filtre coché n'est pas appliqué en double
      expect(deliverableQuery.sql.match(/"same_day_delivery" = true/g)).toHaveLength(1);
    });

    it("compte 0 après l'heure limite", async () => {
      jest.useFakeTimers({ now: new Date('2026-10-06T13:00:00Z'), doNotFake: ['nextTick'] });
      jest.spyOn(SelectQueryBuilder.prototype, 'getCount').mockImplementation(function (this: SelectQueryBuilder<Bouquet>) {
        const [sql] = this.getQueryAndParameters();
        return Promise.resolve(sql.includes('1 = 0') ? 0 : 6);
      });

      const facets = await service.getFacets({});
      jest.useRealTimers();

      expect(facets.deliverableToday).toBe(0);
    });

    it('compte les couleurs sans le filtre couleur, mais avec les autres', async () => {
      await service.getFacets({ categories: ['cat-1'], search: 'rose', colors: ['rose'] });

      // Les bouquets retenus, sans filtre couleur, puis joints aux couleurs actives
      expect(colorsQuery.sql).toContain('FROM (SELECT "bouquet"."id" AS "bouquet_id" FROM "bouquets" "bouquet"');
      expect(colorsQuery.sql).not.toContain('c.slug IN');
      expect(colorsQuery.sql).toContain('"bouquet"."category_id" IN ($3)');
      expect(colorsQuery.sql).toContain('ILIKE');
      expect(colorsQuery.sql).toContain('WHERE c.is_active = true');
      expect(colorsQuery.sql).toContain('ORDER BY c.display_order ASC, c.name ASC');
      expect(colorsQuery.parameters).toEqual(['available', '%rose%', 'cat-1']);
    });

    it('applique le filtre couleur aux autres groupes de facettes', async () => {
      await service.getFacets({ colors: ['rose', 'blanc'] });

      expect(categoryQuery.sql).toContain('c.slug IN ($2, $3)');
      expect(bandQuery.sql).toContain('c.slug IN (');
    });

    it('renvoie les couleurs avec leur code hexadécimal et un compteur numérique', async () => {
      colorRows = [
        { id: 'c1', name: 'Rouge', slug: 'rouge', hex: '#C62828', count: '4' },
        { id: 'c2', name: 'Rose', slug: 'rose', hex: '#F48FB1', count: '3' },
      ];

      const facets = await service.getFacets({});

      expect(facets.colors).toEqual([
        { id: 'c1', name: 'Rouge', slug: 'rouge', hex: '#C62828', count: 4 },
        { id: 'c2', name: 'Rose', slug: 'rose', hex: '#F48FB1', count: 3 },
      ]);
    });

    it("n'affiche aucune couleur quand aucun bouquet n'en porte", async () => {
      const facets = await service.getFacets({});

      expect(facets.colors).toEqual([]);
    });

    it('indique si le tri par popularité est disponible', async () => {
      countedOrders = POPULARITY_MIN_ORDERS - 1;
      await expect(service.getFacets({})).resolves.toMatchObject({ popularEnabled: false });

      // Le compte des commandes reste en cache quelques secondes : service neuf
      newService();
      countedOrders = POPULARITY_MIN_ORDERS;
      await expect(service.getFacets({})).resolves.toMatchObject({ popularEnabled: true });
    });
  });
});
