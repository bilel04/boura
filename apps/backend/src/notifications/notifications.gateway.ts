import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Notification } from './entities/notification.entity';
import { Role } from 'src/users/entities/user.entity';
import {
  JwtPayload,
  JwtStrategy,
} from '../auth/strategies/jwt.strategy';

const ADMINS_ROOM = 'admins';
// Au-delà, `setTimeout` se déclenche aussitôt
const MAX_TIMER_MS = 2 ** 31 - 1;

interface SocketData {
  adminId: string;
  token: JwtPayload;
}

@WebSocketGateway({ namespace: '/api/notifications' })
export class NotificationsGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  private readonly server!: Server;

  private readonly logger = new Logger(NotificationsGateway.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly jwtStrategy: JwtStrategy,
  ) {}

  // ─── Connexion ────────────────────────────────────────────────────────────

  async handleConnection(client: Socket): Promise<void> {
    try {
      const token =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization?.replace('Bearer ', '');
      if (!token) throw new Error('Token manquant');

      // Mêmes contrôles que sur HTTP : type, révocation, version, rôle en base
      const payload = this.jwtService.verify<JwtPayload>(token as string);
      const user = await this.jwtStrategy.validate(null, payload);

      if (user.role !== Role.ADMIN) throw new Error('Accès refusé');
      // Stocker l'adminId sur le socket pour usage ultérieur
      Object.assign(client.data, { adminId: user.id, token: payload });
      await client.join(ADMINS_ROOM);
      this.disconnectAtExpiry(client, payload);
      this.logger.log(`Admin connecté : ${user.id} (${client.id})`);
    } catch (err) {
      this.logger.warn(`Connexion rejetée : ${(err as Error).message}`);
      client.disconnect();
    }
  }

  /** La connexion ne survit pas à son jeton : l'admin revient avec un jeton neuf. */
  private disconnectAtExpiry(client: Socket, { exp }: JwtPayload): void {
    if (!exp) return;
    const timer = setTimeout(
      () => client.disconnect(true),
      Math.min(exp * 1000 - Date.now(), MAX_TIMER_MS),
    );
    client.once('disconnect', () => clearTimeout(timer));
  }

  handleDisconnect(client: Socket): void {
    this.logger.log(`Admin déconnecté : ${client.id}`);
  }

  // ─── Broadcast ────────────────────────────────────────────────────────────

  /**
   * La connexion survit à une désactivation ou à un changement de rôle : les
   * droits sont revérifiés avant chaque envoi.
   */
  async broadcastToAdmins(event: string, data: Notification): Promise<void> {
    const sockets = await this.server.in(ADMINS_ROOM).fetchSockets();
    await Promise.all(
      sockets.map(async (socket) => {
        try {
          const user = await this.jwtStrategy.validate(
            null,
            (socket.data as SocketData).token,
          );
          if (user.role !== Role.ADMIN) {
            throw new UnauthorizedException('Accès refusé');
          }
          socket.emit(event, data);
        } catch (err) {
          this.logger.warn(`Envoi refusé : ${(err as Error).message}`);
          // Une panne de la base ne doit pas couper les administrateurs
          if (err instanceof UnauthorizedException) socket.disconnect(true);
        }
      }),
    );
  }

  // ─── Events entrants (client → serveur) ───────────────────────────────────

  @SubscribeMessage('notifications:mark-read')
  handleMarkRead(
    @MessageBody() id: string,
    @ConnectedSocket() client: Socket,
  ): void {
    // Délégué au service via l'event — le controller REST gère aussi ce cas
    client.emit('notifications:marked', { id });
  }
}
