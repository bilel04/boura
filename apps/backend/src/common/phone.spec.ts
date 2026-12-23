import { normalizePhone } from './phone';

describe('téléphone', () => {
  it('donne l’indicatif tunisien à un numéro local et garde celui d’un numéro étranger', () => {
    expect(normalizePhone('22 123 456')).toBe('+21622123456');
    expect(normalizePhone('+216 22 123 456')).toBe('+21622123456');
    expect(normalizePhone('+33 6 12 34 56 78')).toBe('+33612345678');
    expect(normalizePhone('12')).toBe('12');
  });
});
