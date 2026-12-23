import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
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
import { originAllowed, readSessionToken } from '../auth/session-cookie';
import { SessionsService } from '../auth/sessions.service';

const ADMINS_ROOM = 'admins';
// Au-delà, `setTimeout` se déclenche aussitôt
const MAX_TIMER_MS = 2 ** 31 - 1;

interface SocketData {
  adminId: string;
  /** Selon la façon dont la connexion s'est annoncée. */
  sessionId?: string;
  token?: JwtPayload;
}

const userRoom = (userId: string) => `user:${userId}`;
const sessionRoom = (sessionId: string) => `session:${sessionId}`;

@WebSocketGateway({ namespace: '/api/notifications' })
export class NotificationsGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  private readonly server!: Server;

  private readonly logger = new Logger(NotificationsGateway.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly jwtStrategy: JwtStrategy,
    private readonly sessions: SessionsService,
  ) {}

  /** Une session fermée coupe aussitôt ses connexions. */
  afterInit(): void {
    this.sessions.revoked$.subscribe((revocation) => {
      const room = 'sessionId' in revocation
        ? sessionRoom(revocation.sessionId)
        : userRoom(revocation.userId);
      this.server.in(room).disconnectSockets(true);
    });
  }

  // ─── Connexion ────────────────────────────────────────────────────────────

  async handleConnection(client: Socket): Promise<void> {
    try {
      const cookie = readSessionToken(client.handshake.headers?.cookie);
      const data = cookie
        ? await this.fromCookie(client, cookie)
        : await this.fromToken(client);
      // Stocker l'identité sur le socket pour usage ultérieur
      Object.assign(client.data, data);
      await client.join([
        ADMINS_ROOM,
        userRoom(data.adminId),
        ...(data.sessionId ? [sessionRoom(data.sessionId)] : []),
      ]);
      this.logger.log(`Admin connecté : ${data.adminId} (${client.id})`);
    } catch (err) {
      this.logger.warn(`Connexion rejetée : ${(err as Error).message}`);
      client.disconnect();
    }
  }

  private async fromCookie(client: Socket, cookie: string): Promise<SocketData> {
    // CORS ne protège pas une connexion WebSocket : l'origine est vérifiée ici
    const { origin } = client.handshake.headers;
    if (!originAllowed(origin, true, this.configService.get('FRONTEND_ADMIN_URL'))) {
      throw new Error('Origine refusée');
    }
    const session = await this.sessions.resolve(cookie);
    if (session?.user.role !== Role.ADMIN) throw new Error('Accès refusé');
    this.disconnectAt(client, session.expiresAt.getTime());
    return { adminId: session.user.id, sessionId: session.id };
  }

  private async fromToken(client: Socket): Promise<SocketData> {
    const token =
      client.handshake.auth?.token ||
      client.handshake.headers?.authorization?.replace('Bearer ', '');
    if (!token) throw new Error('Token manquant');

    // Mêmes contrôles que sur HTTP : type, révocation, version, rôle en base
    const payload = this.jwtService.verify<JwtPayload>(token as string);
    const user = await this.jwtStrategy.validate(null, payload);
    if (user.role !== Role.ADMIN) throw new Error('Accès refusé');
    if (payload.exp) this.disconnectAt(client, payload.exp * 1000);
    return { adminId: user.id, token: payload };
  }

  /** La connexion ne survit pas à ce qui l'a ouverte. */
  private disconnectAt(client: Socket, expiresAt: number): void {
    const timer = setTimeout(
      () => client.disconnect(true),
      Math.min(expiresAt - Date.now(), MAX_TIMER_MS),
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
          const user = await this.currentUser(socket.data as SocketData);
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

  private async currentUser({ sessionId, token }: SocketData) {
    if (!sessionId) return this.jwtStrategy.validate(null, token!);
    const session = await this.sessions.find(sessionId);
    if (!session) throw new UnauthorizedException('Session expirée');
    return session.user;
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
