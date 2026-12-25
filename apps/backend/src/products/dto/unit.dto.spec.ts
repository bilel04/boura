import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateProductDto } from './create-product.dto';
import { CreateUnitDto } from './unit.dto';
import { UpdateProductDto } from './update-product.dto';

async function refused(type: new () => object, plain: object, property: string): Promise<boolean> {
  const errors = await validate(plainToInstance(type, plain));
  return errors.some((error) => error.property === property);
}

describe('unités : saisie', () => {
  it.each(['Mètre', 'm²', 'Botte de 10', 'Pot (petit)', 'L’unité'])('accepte « %s »', async (name) => {
    expect(await refused(CreateUnitDto, { name }, 'name')).toBe(false);
  });

  it.each(['', '   ', '.', '..', 'a/b', '%'])('refuse « %s »', async (name) => {
    expect(await refused(CreateUnitDto, { name }, 'name')).toBe(true);
  });

  it.each([CreateProductDto, UpdateProductDto])('refuse une unité vide sur un produit', async (type) => {
    expect(await refused(type, { unit: '' }, 'unit')).toBe(true);
  });
});
