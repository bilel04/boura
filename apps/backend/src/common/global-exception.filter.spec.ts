import { ArgumentsHost, Logger } from '@nestjs/common';
import { GlobalExceptionFilter } from './global-exception.filter';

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

  it.each(['22P02', '22007', '22008', '22003', '22021'])('répond 400 à une valeur illisible (%s), sans détail', (code) => {
    const log = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    const body = run(Object.assign(new Error('invalid input syntax for type uuid'), { driverError: { code } }));

    expect(body).toMatchObject({ statusCode: 400, message: ['Valeur invalide dans la requête'] });
    expect(log.mock.calls[0][0]).toContain('invalid input syntax');
  });

  it('garde 500 pour les autres erreurs de la base', () => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
    expect(run(Object.assign(new Error('colonne absente'), { driverError: { code: '42703' } }))).toMatchObject({ statusCode: 500 });
  });
});
