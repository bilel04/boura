import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { EmailService } from './email.service';
import { EmailEntity } from './entities/email.entity';

const message = { name: 'Amel', email: 'amel@example.com', phone: '', subject: 'Question', message: 'Bonjour' };

describe('EmailService', () => {
  const save = jest.fn();
  const send = jest.fn();
  let service: EmailService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new EmailService(
      new ConfigService({ RESEND_API_KEY: 're_test' }),
      { save } as unknown as Repository<EmailEntity>,
    );
    Object.assign(service, { resend: { emails: { send } } });
  });

  it('garde le message et signale l’échec quand Resend refuse sans lever', async () => {
    send.mockResolvedValue({ data: null, error: { name: 'validation_error', message: 'API key is invalid' } });

    await expect(service.sendContactEmail(message)).rejects.toThrow(ServiceUnavailableException);
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ message: 'Bonjour' }));
  });

  it('aboutit quand Resend accepte le message', async () => {
    send.mockResolvedValue({ data: { id: '1' }, error: null });

    await expect(service.sendContactEmail(message)).resolves.toBeUndefined();
  });
});
