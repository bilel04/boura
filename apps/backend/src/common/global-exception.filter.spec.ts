import { ArgumentsHost, Logger, ServiceUnavailableException } from '@nestjs/common';
import { GlobalExceptionFilter } from './global-exception.filter';
import { OrderingDisabledException } from './ordering-enabled.guard';

function run(exception: unknown) {
  const json = jest.fn();
  const request = {
    method: 'GET',
    path: '/api/orders/verify',
    originalUrl: '/api/orders/verify?email=client@example.test',
  };
  const response = { status: () => ({ json }) };
  new GlobalExceptionFilter().catch(exception, {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
  } as unknown as ArgumentsHost);
  return json.mock.calls[0][0] as { requestId: string; message: string[] };
}

describe('Journal des erreurs', () => {
  afterEach(() => jest.restoreAllMocks());

  it('journalise la pile d’une erreur 500 avec son requestId, sans la renvoyer', () => {
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    const body = run(new Error('colonne absente'));

    const [line, stack] = log.mock.calls[0] as [string, string];
    expect(line).toContain(body.requestId);
    expect(line).not.toContain('client@example.test');
    expect(stack).toContain('colonne absente');
    expect(JSON.stringify(body)).not.toContain('colonne absente');
  });
});

describe('Messages des réponses 5xx', () => {
  beforeEach(() => jest.spyOn(Logger.prototype, 'error').mockImplementation());
  afterEach(() => jest.restoreAllMocks());

  it('laisse passer le refus prévu de la commande en ligne', () => {
    expect(run(new OrderingDisabledException()).message).toEqual([
      "La commande en ligne n'est pas encore ouverte.",
    ]);
  });

  it('masque toute autre 503, même au texte identique', () => {
    const other = new ServiceUnavailableException("La commande en ligne n'est pas encore ouverte.");

    expect(run(other).message).toEqual(['Une erreur interne est survenue']);
  });
});
