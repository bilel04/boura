import {
  CanActivate,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Refus prévu, et non panne : le filtre global laisse passer son message, le
 * seul parmi les réponses 5xx.
 */
export class OrderingDisabledException extends ServiceUnavailableException {
  constructor() {
    super({
      message: "La commande en ligne n'est pas encore ouverte.",
      error: 'Service Unavailable',
      code: 'ORDERING_DISABLED',
    });
  }
}

// Online ordering is closed unless ORDERING_ENABLED is "true". Hiding the
// buttons on the site does not close the API: this does. Orders entered from
// the back office go through other routes and are not affected.
//
// The site's own NEXT_PUBLIC_ORDERING_ENABLED is the fallback, so that the
// shared root .env opens or closes both sides with one line.
@Injectable()
export class OrderingEnabledGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(): boolean {
    const enabled =
      this.configService.get<string>('ORDERING_ENABLED') ??
      this.configService.get<string>('NEXT_PUBLIC_ORDERING_ENABLED');

    if (enabled !== 'true') {
      throw new OrderingDisabledException();
    }

    return true;
  }
}
