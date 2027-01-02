import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateShopInfoDto } from './update-shop-info.dto';
import { SHOP_INFO_DEFAULTS } from '../shop-info.definitions';

const errorsOn = async (body: object) =>
  (await validate(plainToInstance(UpdateShopInfoDto, body))).map((error) => error.property);

describe('UpdateShopInfoDto — téléphone', () => {
  it.each(['27 273 760', '27273760', '+216 27 273 760'])(
    'accepte %p et le ramène à +216 27 273 760',
    async (phone) => {
      const dto = plainToInstance(UpdateShopInfoDto, { phone });

      expect(await validate(dto)).toEqual([]);
      expect(dto.phone).toBe('+216 27 273 760');
    },
  );

  it.each(['2727376', '+33 6 12 34 56 78', 'numéro'])('refuse %p', async (phone) => {
    expect(await errorsOn({ phone })).toEqual(['phone']);
  });

  it('accepte null pour rétablir la valeur par défaut', async () => {
    expect(await errorsOn({ phone: null })).toEqual([]);
  });
});

describe('UpdateShopInfoDto — ouverture de Houmt Souk', () => {
  it('accepte une date et des heures', async () => {
    expect(
      await errorsOn({ houmtSoukOpeningDate: '2027-01-16', houmtSoukOpeningStart: '10:00', houmtSoukOpeningEnd: '20:00' }),
    ).toEqual([]);
  });

  it.each(['2027-02-31', '10/01/2027', '2027-01-10T11:00:00Z'])('refuse la date %p', async (houmtSoukOpeningDate) => {
    expect(await errorsOn({ houmtSoukOpeningDate })).toEqual(['houmtSoukOpeningDate']);
  });

  it.each(['24:00', '9:00', '11h'])('refuse l’heure %p', async (houmtSoukOpeningStart) => {
    expect(await errorsOn({ houmtSoukOpeningStart })).toEqual(['houmtSoukOpeningStart']);
  });
});

describe('UpdateShopInfoDto', () => {
  it('accepte les liens par défaut de la boutique', async () => {
    expect(
      await errorsOn({
        instagram: SHOP_INFO_DEFAULTS.instagram,
        facebook: SHOP_INFO_DEFAULTS.facebook,
      }),
    ).toEqual([]);
  });

  it.each([
    ['instagram', 'https://instagram.com/boura_by_cha'],
    ['instagram', 'https://www.Instagram.com/boura_by_cha/'],
    ['instagram', 'https://instagr.am/boura_by_cha'],
    ['instagram', 'https://m.instagram.com/boura_by_cha'],
    ['facebook', 'https://facebook.com/profile.php?id=123'],
    ['facebook', 'https://m.facebook.com/EntretienJardinVentePlanteDecor'],
    ['facebook', 'https://fb.com/EntretienJardinVentePlanteDecor'],
  ])('accepte un lien %s valide : %p', async (field, url) => {
    expect(await errorsOn({ [field]: url })).toEqual([]);
  });

  it.each([
    ['instagram', 'http://www.instagram.com/boura_by_cha'],
    ['instagram', 'https://www.instagram.com/'],
    ['instagram', 'https://www.instagramXcom/boura_by_cha'],
    ['instagram', 'https://www.facebook.com/boura'],
    ['instagram', 'https://evil.example/instagram.com/boura'],
    ['facebook', 'https://www.instagram.com/boura'],
    ['facebook', 'https://facebook.com/a page'],
    ['facebook', 'https://fb.me/boura'],
    ['facebook', 'https://mfacebook.com/boura'],
    ['instagram', 'https://instagr.am.evil.example/boura'],
  ])('refuse un lien %s invalide : %p', async (field, url) => {
    expect(await errorsOn({ [field]: url })).toEqual([field]);
  });

  it('accepte null pour rétablir la valeur par défaut', async () => {
    expect(await errorsOn({ instagram: null, facebook: null })).toEqual([]);
  });
});
