import {
  CanActivate,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

// Online ordering is closed unless ORDERING_ENABLED is "true". Hiding the
// buttons on the site does not close the API: this does. Orders entered from
// the back office go through other routes and are not affected.
@Injectable()
export class OrderingEnabledGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(): boolean {
    if (this.configService.get<string>('ORDERING_ENABLED') !== 'true') {
      throw new ServiceUnavailableException(
        "La commande en ligne n'est pas encore ouverte.",
      );
    }

    return true;
  }
}
