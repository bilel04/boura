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
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Notification } from './entities/notification.entity';
import { Role } from 'src/users/entities/user.entity';
import {
  JwtPayload,
  JwtStrategy,
} from '../auth/strategies/jwt.strategy';

const ADMINS_ROOM = 'admins';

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
      const user = await this.jwtStrategy.validate(
        null,
        this.jwtService.verify<JwtPayload>(token as string),
      );

      if (user.role !== Role.ADMIN) throw new Error('Accès refusé');
      // Stocker l'adminId sur le socket pour usage ultérieur
      client.data.adminId = user.id;
      await client.join(ADMINS_ROOM);
      this.logger.log(`Admin connecté : ${client.data.adminId} (${client.id})`);
    } catch (err) {
      this.logger.warn(`Connexion rejetée : ${(err as Error).message}`);
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket): void {
    this.logger.log(`Admin déconnecté : ${client.id}`);
  }

  // ─── Broadcast ────────────────────────────────────────────────────────────

  broadcastToAdmins(event: string, data: Notification): void {
    this.server.to(ADMINS_ROOM).emit(event, data);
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
