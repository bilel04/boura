import { ConfigService } from '@nestjs/config';
import { Shop } from '../common/shop';
import { Role } from '../users/entities/user.entity';
import { DIRECT_SEND_TIMEOUT_MS, EmailService } from './email.service';
import { accessLabel, NewMember } from './templates/new-member';

const member: NewMember = {
  id: 'u-1', name: 'Amel', email: 'amel@boura.tn', role: Role.COURIER, shop: Shop.MIDOUN, accessEndsOn: null,
};

describe('accessLabel', () => {
  it.each([
    [Role.ADMIN, Shop.MIDOUN, 'Administrateur'],
    [Role.FLEURISTE, Shop.MIDOUN, 'Fleuriste · boutique de Midoun'],
    [Role.FLEURISTE, Shop.HOUMT_SOUK, 'Fleuriste · boutique de Houmt Souk'],
    [Role.COURIER, Shop.HOUMT_SOUK, 'Livreur'],
  ])('décrit l’accès %s (%s)', (role, shop, label) => {
    expect(accessLabel({ role, shop, accessEndsOn: null })).toBe(label);
  });

  it.each([
    ['2027-01-31', '31 janvier 2027'],
    ['2027-01-01', '1 janvier 2027'],
  ])('ajoute le dernier jour %s sans le décaler', (accessEndsOn, day) => {
    expect(accessLabel({ role: Role.COURIER, shop: Shop.MIDOUN, accessEndsOn })).toBe(`Livreur · jusqu’au ${day}`);
  });
});

describe('EmailService.sendNewMember', () => {
  const send = jest.fn();
  let service: EmailService;

  beforeEach(() => {
    jest.resetAllMocks();
    send.mockResolvedValue({ data: { id: '1' }, error: null });
    service = new EmailService(new ConfigService({
      RESEND_API_KEY: 're_test',
      FRONTEND_ADMIN_URL: 'https://admin.boura.tn,https://previsualisation.boura.tn',
    }));
    Object.assign(service, { resend: { emails: { send } } });
  });

  it('envoie le template publié avec ses variables, sans objet ni contenu', async () => {
    await service.sendNewMember(member, 'Motdepasse-1');

    const [email, options] = send.mock.calls[0] as [Record<string, unknown>, { idempotencyKey: string }];
    expect(email).toEqual({
      from: expect.stringContaining('Boura Fleuriste') as string,
      to: 'amel@boura.tn',
      template: {
        id: 'boura-nouveau-membre',
        variables: {
          NOM_MEMBRE: 'Amel',
          EMAIL_CONNEXION: 'amel@boura.tn',
          MOT_DE_PASSE: 'Motdepasse-1',
          ACCES: 'Livreur',
          URL_CONNEXION: 'https://admin.boura.tn/login',
        },
      },
    });
    expect(options.idempotencyKey).toMatch(/^new-member\/u-1\/[0-9a-f]{32}$/);
  });

  it('échappe ce qui est saisi', async () => {
    await service.sendNewMember({ ...member, name: '<b>Amel</b>', email: 'a&b@boura.tn' }, 'a<b>&"c');

    const [{ template }] = send.mock.calls[0] as [{ template: { variables: Record<string, string> } }];
    expect(template.variables).toMatchObject({
      NOM_MEMBRE: '&lt;b&gt;Amel&lt;/b&gt;',
      EMAIL_CONNEXION: 'a&amp;b@boura.tn',
      MOT_DE_PASSE: 'a&lt;b&gt;&amp;&quot;c',
    });
  });

  it('lève l’erreur sous le code de Resend', async () => {
    send.mockResolvedValue({ data: null, error: { name: 'validation_error', message: 'refusé' } });

    await expect(service.sendNewMember(member, 'Motdepasse-1')).rejects.toMatchObject({ name: 'validation_error' });
  });

  it('répond avant que l’admin abandonne sa requête, à 10 s', () => {
    expect(DIRECT_SEND_TIMEOUT_MS).toBeLessThanOrEqual(5_000);
  });

  it('abandonne un envoi qui ne répond pas', async () => {
    send.mockReturnValue(new Promise(() => {}));
    jest.useFakeTimers();
    try {
      const outcome = expect(service.sendNewMember(member, 'Motdepasse-1')).rejects.toMatchObject({ name: 'timeout' });
      await jest.advanceTimersByTimeAsync(DIRECT_SEND_TIMEOUT_MS);
      await outcome;
    } finally {
      jest.useRealTimers();
    }
  });
});
