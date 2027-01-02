import { ServiceUnavailableException } from '@nestjs/common';
import { FacetsCache } from './facets-cache';

const deferred = () => {
  let resolve!: (value: number) => void;
  const promise = new Promise<number>((done) => (resolve = done));
  return { promise, resolve };
};

describe('FacetsCache', () => {
  afterEach(() => jest.useRealTimers());

  it('partage un calcul entre demandes identiques, puis le refait après le délai', async () => {
    jest.useFakeTimers();
    const cache = new FacetsCache<number>(1000);
    const load = jest.fn().mockResolvedValue(1);

    await Promise.all([cache.get('a', load), cache.get('a', load)]);
    expect(load).toHaveBeenCalledTimes(1);

    jest.advanceTimersByTime(1001);
    await cache.get('a', load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('ne garde pas un échec', async () => {
    const cache = new FacetsCache<number>();
    await expect(cache.get('a', () => Promise.reject(new Error('panne')))).rejects.toThrow('panne');
    await expect(cache.get('a', () => Promise.resolve(2))).resolves.toBe(2);
  });

  it('limite les calculs simultanés et refuse quand la file est pleine', async () => {
    const cache = new FacetsCache<number>(1000, 10, 1, 1);
    const first = deferred();
    const second = jest.fn().mockResolvedValue(2);

    const a = cache.get('a', () => first.promise);
    const b = cache.get('b', second);
    await expect(cache.get('c', second)).rejects.toThrow(ServiceUnavailableException);
    expect(second).not.toHaveBeenCalled();

    first.resolve(1);
    await expect(Promise.all([a, b])).resolves.toEqual([1, 2]);
    await expect(cache.get('c', second)).resolves.toBe(2);
  });
});
