import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateBouquetDto } from './create-bouquet.dto';
import { UpdateBouquetDto } from './update-bouquet.dto';

const base = {
  categoryId: '6f1c1d2e-3b4a-4c5d-8e9f-0a1b2c3d4e5f',
  name: 'Rose',
  description: 'Une description assez longue',
};
const ID_1 = '0b8f6f57-6b7a-4c1e-9a52-2f6a4c3d1e01';
const ID_2 = '7d1e2c34-5a6b-4f78-8c90-1a2b3c4d5e02';

describe.each([
  ['CreateBouquetDto', CreateBouquetDto, base],
  ['UpdateBouquetDto', UpdateBouquetDto, {}],
])('%s — couleurs', (_name, Dto, extra) => {
  const check = (body: object) =>
    validate(plainToInstance(Dto as new () => object, { ...extra, ...body }));

  it('accepte une ou plusieurs couleurs par identifiant', async () => {
    expect(await check({ colorIds: [ID_1] })).toEqual([]);
    expect(await check({ colorIds: [ID_1, ID_2] })).toEqual([]);
  });

  it('accepte un tableau vide pour retirer toutes les couleurs, et son absence', async () => {
    expect(await check({ colorIds: [] })).toEqual([]);
    expect(await check({})).toEqual([]);
  });

  it("refuse une valeur qui n'est pas un identifiant", async () => {
    const errors = await check({ colorIds: [ID_1, 'rose'] });

    expect(errors[0].property).toBe('colorIds');
  });

  it('refuse une couleur en double', async () => {
    const errors = await check({ colorIds: [ID_1, ID_1] });

    expect(errors[0].property).toBe('colorIds');
  });

  it("refuse une valeur qui n'est pas un tableau", async () => {
    const errors = await check({ colorIds: ID_1 });

    expect(errors[0].property).toBe('colorIds');
  });
});
