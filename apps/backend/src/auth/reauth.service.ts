import { BadRequestException, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { RATE_LIMITS } from '../common/rate-limit/rate-limit';
import { RateLimiterService } from '../common/rate-limit/rate-limiter.service';
import { User } from '../users/entities/user.entity';

/**
 * Redemande le mot de passe avant un geste sensible. Un seul compteur d'essais par
 * compte, tous écrans confondus : une session volée ne doit pas permettre de le deviner.
 */
@Injectable()
export class ReauthService {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly limiter: RateLimiterService,
  ) {}

  /** L'essai est compté avant la comparaison, puis rendu s'il réussit. */
  async matches(userId: string, password: string, passwordHash: string): Promise<boolean> {
    const attempts = `reauth:${userId}`;
    if (this.limiter.consume(attempts, RATE_LIMITS.loginAccount)) {
      throw new HttpException('Trop d’essais. Réessayez plus tard.', HttpStatus.TOO_MANY_REQUESTS);
    }
    const valid = await bcrypt.compare(password, passwordHash);
    if (valid) this.limiter.refund(attempts);
    return valid;
  }

  /** Lève sans mot de passe ou avec un faux. 400 et non 401 : la session reste valable. */
  async require(userId: string, password: string | undefined, missing: string): Promise<void> {
    if (!password) throw new BadRequestException(missing);
    const user = await this.users.findOne({ where: { id: userId }, select: { id: true, passwordHash: true } });
    if (!user || !(await this.matches(userId, password, user.passwordHash))) {
      throw new BadRequestException('Mot de passe incorrect');
    }
  }
}
