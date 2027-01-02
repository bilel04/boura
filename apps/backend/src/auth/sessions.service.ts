import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'node:crypto';
import { Subject } from 'rxjs';
import { type EntityManager, In, LessThanOrEqual, Repository } from 'typeorm';
import { Shop } from '../common/shop';
import { accessOpen, Role, User } from '../users/entities/user.entity';
import { Session } from './entities/session.entity';

/** Une session s'éteint après 24 h sans activité, et après 30 jours dans tous les cas. */
export const SESSION_IDLE_MS = 24 * 60 * 60 * 1000;
export const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
// L'activité n'est notée que de loin en loin : pas d'écriture à chaque requête
const TOUCH_AFTER_MS = 5 * 60 * 1000;

export interface ActiveSession {
  id: string;
  expiresAt: Date;
  user: { id: string; email: string; role: Role; shop: Shop; mustChangePassword: boolean };
}

/** Sessions fermées : une seule, ou toutes celles d'un compte. */
export type Revocation = { sessionId: string } | { userId: string };

/** Le compte tel qu'il a été vérifié : la session ne s'ouvre que s'il n'a pas changé. */
export type VerifiedAccount = Pick<User, 'id' | 'email' | 'passwordHash'>;

const digest = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class SessionsService {
  /** Ce qui reste ouvert au nom d'une session fermée (temps réel) doit s'arrêter. */
  readonly revoked$ = new Subject<Revocation>();

  constructor(
    @InjectRepository(Session)
    private readonly sessions: Repository<Session>,
  ) {}

  /**
   * Rend l'identifiant à poser dans le cookie ; il n'est conservé nulle part.
   * `null` si le compte a été désactivé ou modifié depuis sa vérification.
   */
  async create(account: VerifiedAccount): Promise<string | null> {
    const now = Date.now();
    await this.sessions.delete({ expiresAt: LessThanOrEqual(new Date(now)) });
    await this.sessions.delete({ lastSeenAt: LessThanOrEqual(new Date(now - SESSION_IDLE_MS)) });

    const token = randomBytes(32).toString('base64url');
    const opened = await this.sessions.manager.transaction(async (manager) => {
      // Verrou partagé : une modification en cours du compte est attendue, puis relue
      const current = await manager.findOne(User, {
        where: { id: account.id },
        lock: { mode: 'pessimistic_read' },
      });
      const unchanged =
        !!current && accessOpen(current) &&
        current.passwordHash === account.passwordHash &&
        current.email === account.email;
      if (!unchanged) return false;
      await manager.insert(Session, {
        tokenHash: digest(token),
        userId: account.id,
        lastSeenAt: new Date(now),
        expiresAt: new Date(now + SESSION_MAX_AGE_MS),
      });
      return true;
    });
    return opened ? token : null;
  }

  /** La session de cet identifiant, avec le compte tel qu'il est en base. */
  async resolve(token: string): Promise<ActiveSession | null> {
    const session = await this.load('session.tokenHash = :value', digest(token));
    if (!session) return null;
    if (Date.now() - session.lastSeenAt.getTime() > TOUCH_AFTER_MS) {
      await this.sessions.update(session.id, { lastSeenAt: new Date() });
    }
    return toActive(session);
  }

  /**
   * Vérifie en une requête des sessions déjà ouvertes, sans compter cela comme une
   * activité. Celles qui ne valent plus rien sont absentes du résultat.
   */
  async findMany(sessionIds: string[]): Promise<Map<string, ActiveSession>> {
    if (!sessionIds.length) return new Map();
    const found = await this.sessions.find({ where: { id: In(sessionIds) }, relations: { user: true } });
    return new Map(found.filter(usable).map((session) => [session.id, toActive(session)]));
  }

  async revoke(sessionId: string): Promise<void> {
    await this.sessions.delete(sessionId);
    this.revoked$.next({ sessionId });
  }

  /**
   * Applique `change` au compte et ferme toutes ses sessions : les deux, ou rien.
   * `change` doit écrire la ligne du compte avant tout : ce verrou retient les
   * connexions en cours jusqu'à la validation.
   */
  async revokeAll(userId: string, change: (manager: EntityManager) => Promise<unknown>): Promise<void> {
    await this.sessions.manager.transaction(async (manager) => {
      await change(manager);
      await manager.delete(Session, { userId });
    });
    this.revoked$.next({ userId });
  }

  private async load(condition: string, value: string): Promise<Session | null> {
    const session = await this.sessions
      .createQueryBuilder('session')
      .innerJoinAndSelect('session.user', 'user')
      .where(condition, { value })
      .getOne();
    return session && usable(session) ? session : null;
  }
}

function usable({ user, expiresAt, lastSeenAt }: Session): boolean {
  return accessOpen(user) && expiresAt.getTime() > Date.now() && lastSeenAt.getTime() > Date.now() - SESSION_IDLE_MS;
}

function toActive({ id, expiresAt, user }: Session): ActiveSession {
  const { id: userId, email, role, shop, mustChangePassword } = user;
  return { id, expiresAt, user: { id: userId, email, role, shop, mustChangePassword } };
}
