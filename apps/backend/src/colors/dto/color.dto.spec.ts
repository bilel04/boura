import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateColorDto } from './create-color.dto';
import { UpdateColorDto } from './update-color.dto';

describe.each([
  ['CreateColorDto', CreateColorDto, { name: 'Rose' }],
  ['UpdateColorDto', UpdateColorDto, {}],
])('%s', (_name, Dto, extra) => {
  const make = (body: object) => plainToInstance(Dto as new () => { hex?: string; name?: string }, { ...extra, hex: '#F48FB1', ...body });
  const check = (body: object) => validate(make(body));

  it('accepte un code #RRGGBB', async () => {
    expect(await check({ hex: '#c62828' })).toEqual([]);
  });

  it('passe le code en majuscules et retire les espaces', () => {
    expect(make({ hex: '  #c62828 ' }).hex).toBe('#C62828');
  });

  it.each(['C62828', '#C6282', '#C628288', '#GGGGGG', 'rouge', '#FFF', ''])(
    'refuse le code %p',
    async (hex) => {
      const errors = await check({ hex });

      expect(errors[0].property).toBe('hex');
      expect(Object.values(errors[0].constraints ?? {}).join(' ')).toContain('#RRGGBB');
    },
  );

  it('refuse un nom trop court ou trop long', async () => {
    expect((await check({ name: 'R' }))[0].property).toBe('name');
    expect((await check({ name: 'x'.repeat(31) }))[0].property).toBe('name');
  });

  it('retire les espaces autour du nom', () => {
    expect(make({ name: '  Rose  ' }).name).toBe('Rose');
  });

  it("refuse un ordre d'affichage négatif ou décimal", async () => {
    expect((await check({ displayOrder: -1 }))[0].property).toBe('displayOrder');
    expect((await check({ displayOrder: 1.5 }))[0].property).toBe('displayOrder');
  });
});

describe('UpdateColorDto', () => {
  it('ne porte pas de slug : il reste stable pour les liens de filtre', () => {
    const dto = plainToInstance(UpdateColorDto, { slug: 'autre' });

    expect(dto).not.toHaveProperty('slug', undefined);
    expect(Object.keys(dto)).not.toContain('slug_modifiable');
    expect(UpdateColorDto.prototype).not.toHaveProperty('slug');
  });
});
