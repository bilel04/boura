import { BadRequestException } from '@nestjs/common';
import { instanceToPlain } from 'class-transformer';

import { MAX_PRICE_RANGES, parsePriceRanges } from './effective-price';
import { decimalTransformer } from '../common/decimal.transformer';
import { Bouquet } from './entities/bouquet.entity';
import { BouquetComposition } from './entities/bouquet-composition.entity';

// Ce que l'entité reçoit de la base : le texte passé par le convertisseur de colonne
const read = (value: string) => decimalTransformer.from(value) as number;

function composition(price: string, quantity: number): BouquetComposition {
  return { quantity, product: { price: read(price) } } as unknown as BouquetComposition;
}

function makeBouquet(fields: Partial<Record<keyof Bouquet, unknown>>): Bouquet {
  return Object.assign(new Bouquet(), fields);
}

describe('parsePriceRanges()', () => {
  it('renvoie une liste vide sans paramètre', () => {
    expect(parsePriceRanges(undefined)).toEqual([]);
  });

  it('lit une tranche fermée, ouverte à droite et ouverte à gauche', () => {
    expect(parsePriceRanges(['60-100', '100-', '-59.99'])).toEqual([
      { min: 60, max: 100 },
      { min: 100, max: undefined },
      { min: undefined, max: 59.99 },
    ]);
  });

  it('accepte une valeur seule (un seul paramètre dans la query string)', () => {
    expect(parsePriceRanges('0-60')).toEqual([{ min: 0, max: 60 }]);
  });

  it.each(['abc', '-', '', '60', '100-60', '10-20-30', '1e3-5', '-5--1'])(
    'refuse "%s"',
    (value) => {
      expect(() => parsePriceRanges([value])).toThrow(BadRequestException);
    },
  );
});

describe('Bouquet — prix effectif', () => {
  it('prend le prix saisi, converti en nombre', () => {
    const bouquet = makeBouquet({ price: read('45.50'), compositions: [composition('40.00', 2)] });

    expect(bouquet.calculated_price).toBe(45.5);
    expect(bouquet.effectivePrice).toBe(45.5);
  });

  it('additionne les compositions quand le prix est absent', () => {
    const bouquet = makeBouquet({
      price: null,
      compositions: [composition('40.00', 2), composition('2.50', 4)],
    });

    expect(bouquet.effectivePrice).toBe(90);
  });

  it('vaut 0 sans prix ni composition', () => {
    expect(makeBouquet({ price: null, compositions: [] }).effectivePrice).toBe(0);
  });

  it('reste indéfini quand le prix est absent et les compositions non chargées', () => {
    expect(makeBouquet({ price: null }).effectivePrice).toBeUndefined();
  });

  it('préfère le prix calculé en SQL quand il est fourni', () => {
    const bouquet = makeBouquet({ price: null, sqlEffectivePrice: 80 });

    expect(bouquet.effectivePrice).toBe(80);
  });

  it('sérialise effectivePrice et masque le champ interne', () => {
    const plain = instanceToPlain(makeBouquet({ price: null, sqlEffectivePrice: 80 }));

    expect(plain.effectivePrice).toBe(80);
    expect(plain).not.toHaveProperty('sqlEffectivePrice');
  });
});

describe('parsePriceRanges — plafond', () => {
  it(`accepte ${MAX_PRICE_RANGES} tranches et en refuse une de plus`, () => {
    const ranges = Array.from({ length: MAX_PRICE_RANGES }, (_, i) => `${i}-${i + 1}`);

    expect(parsePriceRanges(ranges)).toHaveLength(MAX_PRICE_RANGES);
    expect(() => parsePriceRanges([...ranges, '50-60'])).toThrow(BadRequestException);
  });
});
