import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { JwtStrategy } from '../auth/strategies/jwt.strategy';
import { SessionsService } from '../auth/sessions.service';
import { Role } from '../users/entities/user.entity';
import type { Notification } from './entities/notification.entity';
import { NotificationsGateway } from './notifications.gateway';

async function broadcast(validate: () => Promise<{ role: Role }>) {
  const socket = {
    id: 's1',
    data: { token: {} },
    emit: jest.fn(),
    disconnect: jest.fn(),
  };
  const gateway = new NotificationsGateway(
    {} as JwtService,
    {} as ConfigService,
    { validate } as unknown as JwtStrategy,
    {} as SessionsService,
  );
  Object.assign(gateway, {
    server: { in: () => ({ fetchSockets: () => Promise.resolve([socket]) }) },
  });
  await gateway.broadcastToAdmins('notification:new', {} as Notification);
  return socket;
}

describe('Diffusion aux administrateurs', () => {
  it('envoie à un administrateur toujours autorisé', async () => {
    const socket = await broadcast(() => Promise.resolve({ role: Role.ADMIN }));
    expect(socket.emit).toHaveBeenCalled();
    expect(socket.disconnect).not.toHaveBeenCalled();
  });

  it.each([
    ['rétrogradé', () => Promise.resolve({ role: Role.FLEURISTE })],
    [
      'désactivé ou révoqué',
      (): Promise<{ role: Role }> =>
        Promise.reject(new UnauthorizedException()),
    ],
  ])('coupe un compte %s sans rien lui envoyer', async (_, validate) => {
    const socket = await broadcast(validate);
    expect(socket.emit).not.toHaveBeenCalled();
    expect(socket.disconnect).toHaveBeenCalledWith(true);
  });

  it('n’envoie rien mais garde la connexion si le contrôle échoue', async () => {
    const socket = await broadcast(() =>
      Promise.reject(new Error('base injoignable')),
    );
    expect(socket.emit).not.toHaveBeenCalled();
    expect(socket.disconnect).not.toHaveBeenCalled();
  });
});

describe('Expiration du jeton', () => {
  afterEach(() => jest.useRealTimers());

  async function connect() {
    jest.useFakeTimers({ now: new Date('2026-12-15T10:00:00Z') });
    const listeners: Record<string, () => void> = {};
    const client = {
      id: 's1',
      data: {},
      handshake: { auth: { token: 'jeton' } },
      join: jest.fn(),
      disconnect: jest.fn(),
      once: jest.fn((event: string, run: () => void) => {
        listeners[event] = run;
      }),
    };
    const exp = Date.now() / 1000 + 900;
    const gateway = new NotificationsGateway(
      { verify: () => ({ exp }) } as unknown as JwtService,
      {} as ConfigService,
      {
        validate: () => Promise.resolve({ id: 'a1', role: Role.ADMIN }),
      } as unknown as JwtStrategy,
      {} as SessionsService,
    );
    await gateway.handleConnection(client as never);
    return { client, listeners };
  }

  it('coupe la connexion quand le jeton échoit, pas avant', async () => {
    const { client } = await connect();
    jest.advanceTimersByTime(899_000);
    expect(client.disconnect).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1_000);
    expect(client.disconnect).toHaveBeenCalledWith(true);
  });

  it('oublie l’échéance d’une connexion déjà fermée', async () => {
    const { client, listeners } = await connect();
    listeners.disconnect();
    jest.advanceTimersByTime(900_000);
    expect(client.disconnect).not.toHaveBeenCalled();
  });
});
