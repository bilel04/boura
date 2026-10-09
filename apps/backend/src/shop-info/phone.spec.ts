import { normalizeTunisianPhone } from './phone';

describe('normalizeTunisianPhone', () => {
  it.each([
    '27273760',
    '27 273 760',
    '27.273.760',
    '27-273-760',
    ' 27 273 760 ',
    '+216 27 273 760',
    '+21627273760',
    '00216 27 273 760',
    '216 27273760',
  ])('ramène %p à +216 27 273 760', (value) => {
    expect(normalizeTunisianPhone(value)).toBe('+216 27 273 760');
  });

  it.each([
    '2727376', // 7 chiffres
    '272737600', // 9 chiffres
    '+33 6 12 34 56 78', // numéro étranger
    '+216 2727376',
    '27 273 76O', // lettre O
    '',
  ])('refuse %p', (value) => {
    expect(normalizeTunisianPhone(value)).toBeNull();
  });
});
