import { positiveInt } from './pagination';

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
});
