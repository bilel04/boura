import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateBouquetDto } from './create-bouquet.dto';
import { UpdateBouquetDto } from './update-bouquet.dto';

const base = {
  categoryId: '6f1c1d2e-3b4a-4c5d-8e9f-0a1b2c3d4e5f',
  name: 'Rose',
  description: 'Une description assez longue',
};

describe.each([
  ['CreateBouquetDto', CreateBouquetDto, base],
  ['UpdateBouquetDto', UpdateBouquetDto, {}],
])('%s — promotion', (_name, Dto, extra) => {
  const check = (body: object) =>
    validate(plainToInstance(Dto as new () => object, { ...extra, ...body }));

  it("accepte un prix d'origine et une étiquette", async () => {
    expect(await check({ price: 80, compareAtPrice: 100, badge: 'Vase offert' })).toEqual([]);
  });

  it("accepte null pour retirer le prix d'origine et l'étiquette", async () => {
    expect(await check({ compareAtPrice: null, badge: null })).toEqual([]);
  });

  it("refuse un prix d'origine négatif", async () => {
    const errors = await check({ compareAtPrice: -1 });
    expect(errors[0].property).toBe('compareAtPrice');
  });

  it("refuse une étiquette de plus de 30 caractères", async () => {
    const errors = await check({ badge: 'x'.repeat(31) });
    expect(errors[0].property).toBe('badge');
  });

  it("transforme une étiquette vide ou d'espaces en null", () => {
    const dto = plainToInstance(Dto as new () => { badge?: string | null }, {
      ...extra,
      badge: '   ',
    });
    expect(dto.badge).toBeNull();
  });

  it('accepte les photos sous forme d\'objet et refuse une URL invalide', async () => {
    const main = 'https://cdn.example.com/rose.jpg';
    expect(await check({ images: { main, gallery: [main] } })).toEqual([]);

    const errors = await check({ images: { main: 'pas-une-url' } });
    expect(errors[0].property).toBe('images');
  });

  it('accepte null pour retirer le prix saisi', async () => {
    expect(await check({ price: null })).toEqual([]);
  });
});
