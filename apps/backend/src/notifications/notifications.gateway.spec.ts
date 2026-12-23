import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { JwtStrategy } from '../auth/strategies/jwt.strategy';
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
