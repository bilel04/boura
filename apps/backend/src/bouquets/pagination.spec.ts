import { MAX_PAGE_SIZE, positiveInt } from './pagination';

describe('positiveInt', () => {
  it('garde un entier strictement positif', () => {
    expect(positiveInt(3, 1)).toBe(3);
    expect(positiveInt('12', 10)).toBe(12);
  });

  it('retombe sur la valeur par défaut quand le paramètre est absent (NaN après conversion)', () => {
    expect(positiveInt(undefined, 1)).toBe(1);
    expect(positiveInt(NaN, 10)).toBe(10);
  });

  it.each([0, -2, 1.5, 'abc', null, Infinity])('refuse %p', (value) => {
    expect(positiveInt(value, 7)).toBe(7);
  });

  it('ramène une valeur trop grande au plafond', () => {
    expect(positiveInt(10_000, 10, MAX_PAGE_SIZE)).toBe(MAX_PAGE_SIZE);
    expect(positiveInt('501', 10, MAX_PAGE_SIZE)).toBe(MAX_PAGE_SIZE);
  });

  it('garde une valeur égale ou inférieure au plafond', () => {
    expect(positiveInt(MAX_PAGE_SIZE, 10, MAX_PAGE_SIZE)).toBe(MAX_PAGE_SIZE);
    expect(positiveInt(12, 10, MAX_PAGE_SIZE)).toBe(12);
  });

  it('applique la valeur par défaut, pas le plafond, à une valeur invalide', () => {
    expect(positiveInt(NaN, 10, MAX_PAGE_SIZE)).toBe(10);
    expect(positiveInt(-3, 10, MAX_PAGE_SIZE)).toBe(10);
  });

  it('ne plafonne pas sans maximum (page)', () => {
    expect(positiveInt(10_000, 1)).toBe(10_000);
  });
});
