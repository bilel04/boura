import { parseOrigins, primaryOrigin } from './origins';

describe('Origines des applications web', () => {
  const list = 'https://boura.tn/, https://www.boura.tn';

  it('autorise chaque origine de la liste', () => {
    expect(parseOrigins(list)).toEqual([
      'https://boura.tn/',
      'https://www.boura.tn',
    ]);
  });

  it('construit les liens avec la première seulement, sans barre finale', () => {
    expect(primaryOrigin(list)).toBe('https://boura.tn');
    expect(primaryOrigin(undefined)).toBe('');
  });
});
