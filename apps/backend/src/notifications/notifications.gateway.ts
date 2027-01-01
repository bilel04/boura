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
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Notification } from './entities/notification.entity';
import { Role } from 'src/users/entities/user.entity';
import { originAllowed, readSessionToken } from '../auth/session-cookie';
import { SessionsService } from '../auth/sessions.service';

const ADMINS_ROOM = 'admins';
// Les fleuristes : des signaux sans donnée, jamais les alertes
const WORKSHOP_ROOM = 'workshop';
// Les livreurs : le même genre de signal, sur leur propre canal
const COURIERS_ROOM = 'couriers';
const ROOMS: Record<Role, string> = {
  [Role.ADMIN]: ADMINS_ROOM,
  [Role.FLEURISTE]: WORKSHOP_ROOM,
  [Role.COURIER]: COURIERS_ROOM,
};
// Au-delà, `setTimeout` se déclenche aussitôt
const MAX_TIMER_MS = 2 ** 31 - 1;

interface SocketData {
  adminId: string;
  sessionId: string;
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
    private readonly configService: ConfigService,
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
      const data = await this.authenticate(client);
      // Stocker l'identité sur le socket pour usage ultérieur
      Object.assign(client.data, data);
      await client.join([ROOMS[data.role], userRoom(data.adminId), sessionRoom(data.sessionId)]);
      this.logger.log(`Compte connecté : ${data.adminId} (${client.id})`);
    } catch (err) {
      this.logger.warn(`Connexion rejetée : ${(err as Error).message}`);
      client.disconnect();
    }
  }

  private async authenticate(client: Socket): Promise<SocketData & { role: Role }> {
    // CORS ne protège pas une connexion WebSocket : l'origine est vérifiée ici
    const { origin, cookie } = client.handshake.headers;
    if (!originAllowed(origin, true, this.configService.get('FRONTEND_ADMIN_URL'))) {
      throw new Error('Origine refusée');
    }
    const token = readSessionToken(cookie);
    const session = token ? await this.sessions.resolve(token) : null;
    if (!session || session.user.mustChangePassword) throw new Error('Accès refusé');
    this.disconnectAt(client, session.expiresAt.getTime());
    return { adminId: session.user.id, sessionId: session.id, role: session.user.role };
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
    await this.broadcast([ADMINS_ROOM], [Role.ADMIN], event, data);
  }

  /** Les écrans de l'atelier et des tournées relisent leurs commandes. */
  async broadcastWorkshopChanged(): Promise<void> {
    await Promise.all([
      this.broadcast([ADMINS_ROOM, WORKSHOP_ROOM], [Role.ADMIN, Role.FLEURISTE], 'workshop:changed'),
      this.broadcast([COURIERS_ROOM], [Role.COURIER], 'tours:changed'),
    ]);
  }

  private async broadcast(rooms: string[], roles: Role[], event: string, data?: Notification): Promise<void> {
    const sockets = await this.server.in(rooms).fetchSockets();
    const sessionOf = (socket: (typeof sockets)[number]) => (socket.data as SocketData).sessionId;
    let sessions: Awaited<ReturnType<SessionsService['findMany']>>;
    try {
      // Une seule requête, quel que soit le nombre d'écrans ouverts
      sessions = await this.sessions.findMany([...new Set(sockets.map(sessionOf))]);
    } catch (err) {
      // Une panne de la base ne doit pas couper les administrateurs
      this.logger.warn(`Envoi refusé : ${(err as Error).message}`);
      return;
    }
    for (const socket of sockets) {
      const session = sessions.get(sessionOf(socket));
      if (session && roles.includes(session.user.role)) {
        socket.emit(event, data);
      } else {
        this.logger.warn('Envoi refusé : Accès refusé');
        socket.disconnect(true);
      }
    }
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
