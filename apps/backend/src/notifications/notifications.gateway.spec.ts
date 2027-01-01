import { ConfigService } from '@nestjs/config';
import { SessionsService } from '../auth/sessions.service';
import { Role } from '../users/entities/user.entity';
import type { Notification } from './entities/notification.entity';
import { NotificationsGateway } from './notifications.gateway';

type Session = { user: { role: Role } } | null;

const socketOf = (sessionId: string) => ({
  id: sessionId,
  data: { sessionId },
  emit: jest.fn(),
  disconnect: jest.fn(),
});

async function broadcastTo(sockets: ReturnType<typeof socketOf>[], findMany: jest.Mock) {
  const gateway = new NotificationsGateway(
    {} as ConfigService,
    { findMany } as unknown as SessionsService,
  );
  Object.assign(gateway, {
    server: { in: () => ({ fetchSockets: () => Promise.resolve(sockets) }) },
  });
  await gateway.broadcastToAdmins('notification:new', {} as Notification);
}

async function broadcast(find: () => Promise<Session>) {
  const socket = socketOf('session');
  const findMany = jest.fn(async () => {
    const session = await find();
    return new Map(session ? [['session', session]] : []);
  });
  await broadcastTo([socket], findMany);
  return socket;
}

describe('Diffusion aux administrateurs', () => {
  it('envoie à un administrateur toujours autorisé', async () => {
    const socket = await broadcast(() => Promise.resolve({ user: { role: Role.ADMIN } }));
    expect(socket.emit).toHaveBeenCalled();
    expect(socket.disconnect).not.toHaveBeenCalled();
  });

  it.each([
    ['rétrogradé', () => Promise.resolve({ user: { role: Role.FLEURISTE } })],
    ['dont la session est fermée', () => Promise.resolve(null)],
  ])('coupe un compte %s sans rien lui envoyer', async (_, find) => {
    const socket = await broadcast(find);
    expect(socket.emit).not.toHaveBeenCalled();
    expect(socket.disconnect).toHaveBeenCalledWith(true);
  });

  it('contrôle tous les écrans ouverts en une seule requête', async () => {
    const sockets = [socketOf('a'), socketOf('b'), socketOf('a')];
    const findMany = jest.fn().mockResolvedValue(new Map([['a', { user: { role: Role.ADMIN } }]]));

    await broadcastTo(sockets, findMany);

    expect(findMany).toHaveBeenCalledTimes(1);
    expect(findMany).toHaveBeenCalledWith(['a', 'b']);
    expect(sockets.map((socket) => socket.emit.mock.calls.length)).toEqual([1, 0, 1]);
    expect(sockets[1].disconnect).toHaveBeenCalledWith(true);
  });

  it('n’envoie rien mais garde la connexion si le contrôle échoue', async () => {
    const socket = await broadcast(() =>
      Promise.reject(new Error('base injoignable')),
    );
    expect(socket.emit).not.toHaveBeenCalled();
    expect(socket.disconnect).not.toHaveBeenCalled();
  });
});

describe('Expiration de la session', () => {
  afterEach(() => jest.useRealTimers());

  async function connect() {
    jest.useFakeTimers({ now: new Date('2026-12-15T10:00:00Z') });
    const listeners: Record<string, () => void> = {};
    const client = {
      id: 's1',
      data: {},
      handshake: { headers: { origin: 'https://admin.example.test', cookie: 'boura_session=jeton' } },
      join: jest.fn(),
      disconnect: jest.fn(),
      once: jest.fn((event: string, run: () => void) => {
        listeners[event] = run;
      }),
    };
    const gateway = new NotificationsGateway(
      new ConfigService({ FRONTEND_ADMIN_URL: 'https://admin.example.test' }),
      {
        resolve: () =>
          Promise.resolve({
            id: 's', expiresAt: new Date(Date.now() + 900_000), user: { id: 'a1', role: Role.ADMIN },
          }),
      } as unknown as SessionsService,
    );
    await gateway.handleConnection(client as never);
    return { client, listeners };
  }

  it('coupe la connexion quand la session échoit, pas avant', async () => {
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
