import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { ANY_AUTHENTICATED_KEY } from '../decorators/any-authenticated.decorator';
import { Role, User } from '../../users/entities/user.entity';

/**
 * Fermé par défaut : une route qui n'est ni publique, ni ouverte à tout compte,
 * ni réservée à des rôles est refusée.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];

    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) {
      return true;
    }
    if (
      this.reflector.getAllAndOverride<boolean>(ANY_AUTHENTICATED_KEY, targets)
    ) {
      return true;
    }

    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(
      ROLES_KEY,
      targets,
    );
    const { user } = context.switchToHttp().getRequest<{ user?: User }>();
    return !!user && !!requiredRoles?.includes(user.role);
  }
}
