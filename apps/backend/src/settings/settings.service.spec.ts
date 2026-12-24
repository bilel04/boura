import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { Repository } from 'typeorm';
import { Setting } from './entities/setting.entity';
import { SettingsService } from './settings.service';
import { UpdateSettingsDto } from './dto/update-settings.dto';

describe('SettingsService', () => {
  let stored: Record<string, string>;
  let countedOrders: string;
  let upsert: jest.Mock;
  let remove: jest.Mock;
  let find: jest.Mock;
  let service: SettingsService;
  const savedEnv = {
    min: process.env.POPULARITY_MIN_ORDERS,
    days: process.env.POPULARITY_WINDOW_DAYS,
    badge: process.env.NEW_BADGE_DAYS,
    cutoff: process.env.SAME_DAY_CUTOFF_HOUR,
  };

  beforeEach(() => {
    stored = {};
    countedOrders = '0';
    delete process.env.POPULARITY_MIN_ORDERS;
    delete process.env.POPULARITY_WINDOW_DAYS;
    delete process.env.NEW_BADGE_DAYS;
    delete process.env.SAME_DAY_CUTOFF_HOUR;

    upsert = jest.fn().mockImplementation((row: { key: string; value: string }) => {
      stored[row.key] = row.value;
      return Promise.resolve();
    });
    remove = jest.fn().mockImplementation(({ key }: { key: string }) => {
      delete stored[key];
      return Promise.resolve();
    });
    find = jest
      .fn()
      .mockImplementation(() =>
        Promise.resolve(Object.entries(stored).map(([key, value]) => ({ key, value }))),
      );
    service = new SettingsService({
      find,
      query: () => Promise.resolve([{ count: countedOrders }]),
      upsert,
      delete: remove,
    } as unknown as Repository<Setting>);
  });

  afterAll(() => {
    for (const [name, value] of [
      ['POPULARITY_MIN_ORDERS', savedEnv.min],
      ['POPULARITY_WINDOW_DAYS', savedEnv.days],
      ['NEW_BADGE_DAYS', savedEnv.badge],
      ['SAME_DAY_CUTOFF_HOUR', savedEnv.cutoff],
    ] as const) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  describe('ordre de repli : base, puis variable, puis défaut', () => {
    it('renvoie le défaut sans base ni variable', async () => {
      await expect(service.get('popularityMinOrders')).resolves.toBe(20);
      await expect(service.get('popularityWindowDays')).resolves.toBe(90);
      await expect(service.get('newBadgeDays')).resolves.toBe(30);
      await expect(service.get('sameDayCutoffHour')).resolves.toBe(14);
    });

    it('préfère la variable au défaut', async () => {
      process.env.POPULARITY_MIN_ORDERS = '5';
      await expect(service.get('popularityMinOrders')).resolves.toBe(5);
    });

    it('préfère la base à la variable', async () => {
      process.env.POPULARITY_MIN_ORDERS = '5';
      stored.popularityMinOrders = '8';
      await expect(service.get('popularityMinOrders')).resolves.toBe(8);
    });

    it('ignore une valeur invalide ou hors bornes à chaque niveau', async () => {
      stored.popularityWindowDays = '0'; // < 1
      process.env.POPULARITY_WINDOW_DAYS = 'abc';
      await expect(service.get('popularityWindowDays')).resolves.toBe(90);

      stored.popularityWindowDays = '0';
      process.env.POPULARITY_WINDOW_DAYS = '45';
      await expect(service.get('popularityWindowDays')).resolves.toBe(45);

      stored.popularityMinOrders = '2.5';
      await expect(service.get('popularityMinOrders')).resolves.toBe(20);
    });

    it('accepte 0 quand la borne basse le permet (badge désactivé, tri toujours proposé)', async () => {
      stored.newBadgeDays = '0';
      stored.popularityMinOrders = '0';
      await expect(service.get('newBadgeDays')).resolves.toBe(0);
      await expect(service.get('popularityMinOrders')).resolves.toBe(0);
    });
  });

  describe('lecture groupée', () => {
    it('renvoie les défauts sans base ni variable', async () => {
      await expect(service.getAll()).resolves.toEqual({
        popularityMinOrders: 20,
        popularityWindowDays: 90,
        newBadgeDays: 30,
        sameDayCutoffHour: 14,
        prepHours: 3,
        paymentHours: 48,
        bookingHorizonDays: 60,
      });
    });

    it('applique le même ordre de repli que get()', async () => {
      process.env.POPULARITY_MIN_ORDERS = '5';
      process.env.POPULARITY_WINDOW_DAYS = '45';
      stored.popularityMinOrders = '8'; // la base l'emporte sur la variable
      stored.newBadgeDays = '999'; // hors bornes : repli sur le défaut

      const all = await service.getAll();

      expect(all.popularityMinOrders).toBe(8);
      expect(all.popularityWindowDays).toBe(45);
      expect(all.newBadgeDays).toBe(30);
      await expect(service.get('popularityMinOrders')).resolves.toBe(all.popularityMinOrders);
    });

    it('lit la table une seule fois pour toutes les clés', async () => {
      await service.getAll();
      expect(find).toHaveBeenCalledTimes(1);
    });
  });

  describe('lecture publique', () => {
    it("n'expose que les réglages publics", async () => {
      stored.newBadgeDays = '14';
      stored.popularityMinOrders = '3';
      await expect(service.getPublic()).resolves.toEqual({ newBadgeDays: 14, prepHours: 3, bookingHorizonDays: 60 });
    });
  });

  describe('lecture admin', () => {
    it("indique l'origine de chaque valeur et la valeur de repli", async () => {
      process.env.POPULARITY_WINDOW_DAYS = '60';
      stored.popularityMinOrders = '8';

      const { settings } = await service.getAdmin();
      const byKey = Object.fromEntries(settings.map((s) => [s.key, s]));

      expect(byKey.popularityMinOrders).toMatchObject({
        value: 8,
        source: 'database',
        fallbackValue: 20,
        min: 0,
        max: 10_000,
      });
      expect(byKey.popularityWindowDays).toMatchObject({
        value: 60,
        source: 'environment',
        fallbackValue: 60,
      });
      expect(byKey.newBadgeDays).toMatchObject({ value: 30, source: 'default' });
    });

    it('renvoie les commandes comptées avec la fenêtre et le seuil en vigueur', async () => {
      countedOrders = '12';
      stored.popularityWindowDays = '30';
      stored.popularityMinOrders = '15';

      const { popularity } = await service.getAdmin();

      expect(popularity).toEqual({ countedOrders: 12, windowDays: 30, minOrders: 15 });
    });
  });

  describe('écriture', () => {
    it('enregistre les champs présents, laisse les absents', async () => {
      const result = await service.update({ popularityMinOrders: 10 });

      expect(upsert).toHaveBeenCalledTimes(1);
      expect(upsert).toHaveBeenCalledWith({ key: 'popularityMinOrders', value: '10' }, ['key']);
      expect(remove).not.toHaveBeenCalled();
      expect(result.popularity.minOrders).toBe(10);
    });

    it("`null` retire l'override et rétablit la valeur de repli", async () => {
      process.env.POPULARITY_MIN_ORDERS = '5';
      stored.popularityMinOrders = '10';

      const result = await service.update({ popularityMinOrders: null });

      expect(remove).toHaveBeenCalledWith({ key: 'popularityMinOrders' });
      expect(result.popularity.minOrders).toBe(5);
    });
  });
});

describe('UpdateSettingsDto', () => {
  async function errorsOf(body: Record<string, unknown>) {
    const errors = await validate(plainToInstance(UpdateSettingsDto, body));
    return errors.map((e) => e.property);
  }

  it('accepte des valeurs dans les bornes, `null` et un corps vide', async () => {
    expect(await errorsOf({})).toEqual([]);
    expect(await errorsOf({ popularityMinOrders: 0, popularityWindowDays: 1, newBadgeDays: 0 })).toEqual([]);
    expect(await errorsOf({ popularityMinOrders: null, newBadgeDays: null })).toEqual([]);
    expect(await errorsOf({ sameDayCutoffHour: 0 })).toEqual([]);
    expect(await errorsOf({ sameDayCutoffHour: 23 })).toEqual([]);
  });

  it('refuse les valeurs hors bornes ou non entières', async () => {
    expect(await errorsOf({ popularityMinOrders: -1 })).toEqual(['popularityMinOrders']);
    expect(await errorsOf({ popularityWindowDays: 0 })).toEqual(['popularityWindowDays']);
    expect(await errorsOf({ popularityWindowDays: 366 })).toEqual(['popularityWindowDays']);
    expect(await errorsOf({ newBadgeDays: 2.5 })).toEqual(['newBadgeDays']);
    expect(await errorsOf({ newBadgeDays: '10' })).toEqual(['newBadgeDays']);
    expect(await errorsOf({ sameDayCutoffHour: 24 })).toEqual(['sameDayCutoffHour']);
    expect(await errorsOf({ sameDayCutoffHour: -1 })).toEqual(['sameDayCutoffHour']);
  });
});
