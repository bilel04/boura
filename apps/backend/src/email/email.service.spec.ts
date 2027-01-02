import { ConfigService } from '@nestjs/config';
import { EmailService } from './email.service';

const brand = { imagesUrl: 'https://boura.tn/email', contact: { phone: '+216 27 273 760', email: 'contact@boura.tn' } };

const receivedAt = new Date('2026-12-01T10:00:00Z');
const message = { name: 'Amel', email: 'amel@example.com', phone: '', subject: 'Question', message: 'Bonjour' };

describe('EmailService', () => {
  const send = jest.fn();
  let service: EmailService;
  const sent = (call: number) => (send.mock.calls as [{ html: string; text: string }][])[call][0];
  const keys = () => send.mock.calls.map(([, options]) => (options as { idempotencyKey: string }).idempotencyKey);

  beforeEach(() => {
    jest.resetAllMocks();
    service = new EmailService(new ConfigService({ RESEND_API_KEY: 're_test' }));
    Object.assign(service, { resend: { emails: { send } } });
  });

  it('lève quand Resend refuse sans lever, pour que la file rejoue', async () => {
    send.mockResolvedValue({ data: null, error: { name: 'validation_error', message: 'API key is invalid' } });

    await expect(service.sendContactEmail(message, receivedAt, brand, 'job-1')).rejects.toThrow('API key is invalid');
  });

  it('reprend la même clé pour le même travail et le même contenu', async () => {
    send.mockResolvedValue({ data: { id: '1' }, error: null });

    await service.sendContactEmail(message, receivedAt, brand, 'job-1');
    await service.sendContactEmail(message, receivedAt, brand, 'job-1');
    // Contenu changé : Resend refuserait l'ancienne clé
    await service.sendContactEmail({ ...message, message: 'Bonsoir' }, receivedAt, brand, 'job-1');
    await service.sendContactEmail(message, receivedAt, brand, 'job-2');

    const [first, again, changed, other] = keys();
    expect(again).toBe(first);
    expect(new Set([first, changed, other]).size).toBe(3);
    expect(first).toMatch(/^job-1\/[0-9a-f]{32}$/);
  });

  it.each([
    ['le message à la boutique', (jobId: string) => service.sendContactEmail(message, receivedAt, brand, jobId)],
    ['l’accusé de réception', (jobId: string) => service.sendContactConfirmation(message, receivedAt, brand, jobId)],
  ])('compose %s à l’identique d’un essai à l’autre', async (_, attempt) => {
    send.mockResolvedValue({ data: { id: '1' }, error: null });
    jest.useFakeTimers();
    try {
      jest.setSystemTime(new Date('2026-12-01T10:00:05Z'));
      await attempt('job-1');
      jest.setSystemTime(new Date('2027-01-02T15:00:00Z'));
      await attempt('job-1');
    } finally {
      jest.useRealTimers();
    }

    expect(send.mock.calls[1]).toEqual(send.mock.calls[0]);
    expect(sent(0).text).toContain(
      receivedAt.toLocaleString('fr-TN', { timeZone: 'Africa/Tunis' }),
    );
  });

  it.each([[0, false], [2.5, true]])('affiche la remise de %d TND seulement s’il y en a une', async (discountAmount, shown) => {
    send.mockResolvedValue({ data: { id: '1' }, error: null });

    await service.sendOrderConfirmation({
      customerEmail: 'amel@example.com', customerName: 'Amel', orderNumber: 'BOU-1',
      items: [{ name: 'Douceur', quantity: 1, unitPrice: 30, subtotal: 30 }],
      amounts: { subtotal: 30, delivery: 0, discount: discountAmount, total: 30 - discountAmount, paid: 0, due: 30 - discountAmount },
      handover: { mode: 'pickup', shop: 'Boura Midoun', address: '' },
      day: '2030-01-15', slot: null, recipientName: null, secureUrl: 'https://boura.tn/c', ...brand,    }, 'job-1');

    const { html, text } = sent(0);
    expect([html.includes('>Remise</p></td><td'), text.includes('Remise : - 2,500 TND')]).toEqual([shown, shown]);
  });
});
