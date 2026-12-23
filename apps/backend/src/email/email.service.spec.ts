import { ConfigService } from '@nestjs/config';
import { EmailService } from './email.service';

const message = { name: 'Amel', email: 'amel@example.com', phone: '', subject: 'Question', message: 'Bonjour' };

describe('EmailService', () => {
  const send = jest.fn();
  let service: EmailService;
  const keys = () => send.mock.calls.map(([, options]) => (options as { idempotencyKey: string }).idempotencyKey);

  beforeEach(() => {
    jest.resetAllMocks();
    service = new EmailService(new ConfigService({ RESEND_API_KEY: 're_test' }));
    Object.assign(service, { resend: { emails: { send } } });
  });

  it('lève quand Resend refuse sans lever, pour que la file rejoue', async () => {
    send.mockResolvedValue({ data: null, error: { name: 'validation_error', message: 'API key is invalid' } });

    await expect(service.sendContactEmail(message, 'job-1')).rejects.toThrow('API key is invalid');
  });

  it('reprend la même clé pour le même travail et le même contenu', async () => {
    send.mockResolvedValue({ data: { id: '1' }, error: null });

    await service.sendContactEmail(message, 'job-1');
    await service.sendContactEmail(message, 'job-1');
    // Contenu changé : Resend refuserait l'ancienne clé
    await service.sendContactEmail({ ...message, message: 'Bonsoir' }, 'job-1');
    await service.sendContactEmail(message, 'job-2');

    const [first, again, changed, other] = keys();
    expect(again).toBe(first);
    expect(new Set([first, changed, other]).size).toBe(3);
    expect(first).toMatch(/^job-1\/[0-9a-f]{32}$/);
  });
});
