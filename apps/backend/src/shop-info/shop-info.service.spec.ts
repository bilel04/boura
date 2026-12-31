import { ShopInfoService } from './shop-info.service';
import { SHOP_INFO_DEFAULTS } from './shop-info.definitions';

function build(rows: { key: string; value: string }[] = []) {
  const repo = {
    find: jest.fn().mockResolvedValue(rows),
    delete: jest.fn(),
    upsert: jest.fn(),
    manager: {} as Record<string, unknown>,
  };
  // La transaction écrit par les mêmes espions que le dépôt, sans le paramètre d'entité
  const manager = {
    delete: (_: unknown, where: unknown): unknown => repo.delete(where),
    upsert: (_: unknown, row: unknown, keys: unknown): unknown => repo.upsert(row, keys),
  };
  repo.manager.transaction = jest.fn((work: (m: typeof manager) => Promise<void>) => work(manager));
  return { repo, service: new ShopInfoService(repo as never) };
}

describe('ShopInfoService', () => {
  it('returns the defaults when nothing is stored', async () => {
    const { service } = build();
    await expect(service.get()).resolves.toEqual(SHOP_INFO_DEFAULTS);
  });

  it('prefers a stored value and ignores a blank one', async () => {
    const { service } = build([
      { key: 'shop.phone', value: '+216 11 111 111' },
      { key: 'shop.email', value: '  ' },
    ]);
    const info = await service.get();
    expect(info.phone).toBe('+216 11 111 111');
    expect(info.email).toBe(SHOP_INFO_DEFAULTS.email);
  });

  it('tells the admin where each value comes from, even when it equals the default', async () => {
    const { service } = build([
      { key: 'shop.phone', value: SHOP_INFO_DEFAULTS.phone },
      { key: 'shop.email', value: '  ' },
    ]);
    const info = await service.getForAdmin();
    expect(info.sources.phone).toBe('database');
    expect(info.sources.email).toBe('default');
    expect(info.defaults).toEqual(SHOP_INFO_DEFAULTS);
  });

  it('keeps the public answer free of origins', async () => {
    const { service } = build();
    expect(Object.keys(await service.get())).toEqual(Object.keys(SHOP_INFO_DEFAULTS));
  });

  it('adds the country code to a phone stored without it', async () => {
    const { service } = build([{ key: 'shop.phone', value: '27 273 760' }]);
    await expect(service.get()).resolves.toMatchObject({ phone: '+216 27 273 760' });
  });

  it('leaves an unrecognised stored phone as it is', async () => {
    const { service } = build([{ key: 'shop.phone', value: '+33 6 12 34 56 78' }]);
    await expect(service.get()).resolves.toMatchObject({ phone: '+33 6 12 34 56 78' });
  });

  it.each(['11:00', '09:00'])('refuses a closing time of %p, not after the opening', async (houmtSoukOpeningEnd) => {
    const { repo, service } = build();
    await expect(service.update({ houmtSoukOpeningEnd })).rejects.toThrow('doit suivre');
    expect(repo.upsert).not.toHaveBeenCalled();
  });

  it('upserts present fields and resets null ones', async () => {
    const { repo, service } = build();
    await service.update({ phone: ' +216 22 222 222 ', email: null });
    expect(repo.upsert).toHaveBeenCalledWith({ key: 'shop.phone', value: '+216 22 222 222' }, ['key']);
    expect(repo.delete).toHaveBeenCalledWith({ key: 'shop.email' });
    expect(repo.upsert).toHaveBeenCalledTimes(1);
  });

  it('lets another field be saved when the stored hours are inconsistent', async () => {
    const { repo, service } = build([{ key: 'shop.houmtSoukOpeningStart', value: '18:00' }]);
    await service.update({ phone: '+216 22 222 222' });
    expect(repo.upsert).toHaveBeenCalledTimes(1);
    expect(repo.manager.transaction).toHaveBeenCalledTimes(1);
  });
});
