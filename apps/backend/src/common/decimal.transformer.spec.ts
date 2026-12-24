import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { getMetadataArgsStorage } from 'typeorm';
import { decimalTransformer } from './decimal.transformer';

const SOURCES = join(__dirname, '..');

describe('decimalTransformer', () => {
  it('rend un nombre et laisse null à null', () => {
    expect(decimalTransformer.from('25.00')).toBe(25);
    expect(decimalTransformer.from('0.00')).toBe(0);
    expect(decimalTransformer.from(null)).toBeNull();
    expect(decimalTransformer.from(undefined)).toBeUndefined();
  });

  it('est posé sur toutes les colonnes décimales', () => {
    const files = readdirSync(SOURCES, { recursive: true, encoding: 'utf8' });
    for (const file of files.filter((name) => name.endsWith('.entity.ts'))) {
      jest.requireActual(join(SOURCES, file));
    }

    const decimals = getMetadataArgsStorage().columns.filter((column) =>
      ['decimal', 'numeric', 'money'].includes(column.options.type as string),
    );
    const forgotten = decimals
      .filter((column) => column.options.transformer !== decimalTransformer)
      .map((column) => `${(column.target as { name: string }).name}.${column.propertyName}`);

    expect(decimals.length).toBeGreaterThan(0);
    expect(forgotten).toEqual([]);
  });
});
